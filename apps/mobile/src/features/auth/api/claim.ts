import {
  guestClaimResponseSchema,
  type GuestClaimEntry,
  type GuestClaimResponse,
  type GuestEntityType,
} from '@avuny/workout-contracts';
import { claimGuestData as claimGuestDataRequest } from '../../../api/generated';
import type { MutatorOptions } from '../../../api/mutator';
import {
  buildClaimEntries,
  clearGuestSession,
  expoGuestStore,
  loadGuestSession,
  type GuestStore,
} from '../lib/guest';

const API_BASE_URL =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

/** The contract caps one claim at 500 entities, so a bigger guest cache goes in batches. */
const CLAIM_BATCH = 500;

export type ClaimResult = { ok: true; data: GuestClaimResponse } | { ok: false; code: string };

/** Posts one batch of the guest's rows to the claim endpoint. Never throws: a failure is a retry. */
export async function claimGuestData(
  entries: GuestClaimEntry[],
  token: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<ClaimResult> {
  if (entries.length === 0) return { ok: true, data: { results: [] } };
  try {
    // The generated client, like every other mobile call: the contract is the
    // one source of types, and the mutator never throws on an error status.
    const response = await claimGuestDataRequest(
      { entities: entries },
      { fetchFn, baseUrl, token } as MutatorOptions,
    );
    if (response.status !== 200) return { ok: false, code: 'FAILED' };
    // A 200 whose body does not match the contract must not be trusted: the
    // marker only clears on a response we can read.
    const parsed = guestClaimResponseSchema.safeParse(response.data);
    if (!parsed.success) return { ok: false, code: 'UNEXPECTED' };
    return { ok: true, data: parsed.data };
  } catch {
    return { ok: false, code: 'NETWORK' };
  }
}

/** Sends every entry in contract-sized batches and stops at the first failure. */
export async function claimGuestDataInBatches(
  entries: GuestClaimEntry[],
  token: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<ClaimResult> {
  const results: GuestClaimResponse['results'] = [];
  for (let start = 0; start < entries.length; start += CLAIM_BATCH) {
    const batch = await claimGuestData(entries.slice(start, start + CLAIM_BATCH), token, fetchFn, baseUrl);
    if (!batch.ok) return batch;
    results.push(...batch.data.results);
  }
  return { ok: true, data: { results } };
}

export interface PendingGuestClaim {
  token: string;
  /** The account that takes ownership; the local rows carry it once the claim lands. */
  userId: string;
  loadRows: () => Promise<Array<{ id: string; updatedAt: string }>>;
  /** Re-owns the claimed rows locally, across every claimed type, so they stay visible under the new account. */
  ownRows?: (
    userId: string,
    rows: ReadonlyArray<{ type: GuestEntityType; clientId: string }>,
  ) => Promise<void>;
  /** Where the guest marker lives; defaults to the app store (localStorage or secure storage). */
  store?: GuestStore;
  fetchFn?: typeof fetch;
  baseUrl?: string;
}

/**
 * Claims a guest's local rows after they sign in, and clears the guest marker
 * only when the server has taken ownership and the rows carry the new owner
 * locally. On any failure the guest marker stays, so the next foreground
 * retries instead of losing the rows.
 */
export async function claimPendingGuestData(deps: PendingGuestClaim): Promise<ClaimResult> {
  const store = deps.store ?? (await expoGuestStore());
  const guest = await loadGuestSession(store);
  if (!guest) return { ok: true, data: { results: [] } };

  let rows: Array<{ id: string; updatedAt: string }>;
  try {
    rows = await deps.loadRows();
  } catch {
    // A local read failure is not "the guest has no rows": keep the marker.
    return { ok: false, code: 'LOCAL_READ' };
  }

  const result = await claimGuestDataInBatches(
    buildClaimEntries(rows),
    deps.token,
    deps.fetchFn ?? fetch,
    deps.baseUrl ?? API_BASE_URL,
  );
  if (!result.ok) return result;

  // A row another account already owns stays theirs; it is not this guest's to claim.
  // Every other type the contract carries is re-owned: exercises and workouts today.
  const owned = result.data.results
    .filter((entry) => entry.status !== 'conflict')
    .map((entry) => ({ type: entry.type, clientId: entry.clientId }));
  try {
    await deps.ownRows?.(deps.userId, owned);
  } catch {
    // The claim landed, so the retry is idempotent and only re-owns locally.
    return { ok: false, code: 'LOCAL_WRITE' };
  }

  await clearGuestSession(store);
  return result;
}
