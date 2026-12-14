import type { GuestClaimEntry, GuestClaimResponse } from '@avuny/workout-contracts';
import { buildClaimEntries, clearGuestSession, expoGuestStore, loadGuestSession } from '../lib/guest';

const API_BASE_URL =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

export type ClaimResult = { ok: true; data: GuestClaimResponse } | { ok: false; code: string };

/** Posts the guest's rows to the claim endpoint. Never throws: a failure is a retry. */
export async function claimGuestData(
  entries: GuestClaimEntry[],
  token: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<ClaimResult> {
  if (entries.length === 0) return { ok: true, data: { results: [] } };
  try {
    const response = await fetchFn(`${baseUrl}/auth/guest/claim`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ entities: entries }),
    });
    if (!response.ok) return { ok: false, code: response.status === 409 ? 'CONFLICT' : 'FAILED' };
    return { ok: true, data: (await response.json()) as GuestClaimResponse };
  } catch {
    return { ok: false, code: 'NETWORK' };
  }
}

/**
 * Claims a guest's local rows after they sign in, and clears the guest marker
 * only when the server has taken ownership. On any failure the guest marker
 * stays, so the next foreground retries instead of losing the rows.
 */
export async function claimPendingGuestData(
  token: string,
  loadRows: () => Promise<Array<{ id: string; updatedAt: string }>>,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<ClaimResult> {
  const store = await expoGuestStore();
  const guest = await loadGuestSession(store);
  if (!guest) return { ok: true, data: { results: [] } };
  const rows = await loadRows().catch(() => []);
  const result = await claimGuestData(buildClaimEntries(rows), token, fetchFn, baseUrl);
  if (result.ok) await clearGuestSession(store);
  return result;
}
