import { entitlementsSchema } from '@avuny/workout-contracts';
import { getEntitlements } from '../api/generated';
import type { MutatorOptions } from '../api/mutator';
import type { EntitlementCacheStore } from './store';

/**
 * Background entitlement refresh (Slice 7, #15 step 6). Only this
 * module imports the generated client for entitlements (books
 * pattern); the payload is validated against the contracts schema
 * before it can reach the cache. Refresh runs on launch and
 * foreground, never blocks a screen, and never throws: offline,
 * a rejected token, or a malformed payload all keep the cached
 * row, and cache.ts decides what applies (grace, then the
 * guest/default fallback). A 304 revalidation restarts the grace
 * clock without replacing the payload.
 */
export type EntitlementRefreshResult =
  | { status: 'updated'; version: number }
  | { status: 'not-modified'; version: number }
  | { status: 'unauthorized' }
  | { status: 'offline' }
  | { status: 'error'; message: string };

export interface EntitlementRefreshDeps {
  /** Session token; omit/null for guest (server serves default). */
  token?: string | null;
  /** Owner the fetch is for; null = guest. Stamped on the cache. */
  ownerUserId: string | null;
  fetchFn?: typeof fetch;
  baseUrl?: string;
  now?: () => Date;
}

/** Single-flight per store: launch + foreground share one fetch. */
const inFlight = new WeakMap<
  EntitlementCacheStore,
  Promise<EntitlementRefreshResult>
>();

export function refreshEntitlements(
  store: EntitlementCacheStore,
  deps: EntitlementRefreshDeps,
): Promise<EntitlementRefreshResult> {
  const existing = inFlight.get(store);
  if (existing) return existing;
  const run = runRefresh(store, deps).finally(() => {
    inFlight.delete(store);
  });
  inFlight.set(store, run);
  return run;
}

async function runRefresh(
  store: EntitlementCacheStore,
  deps: EntitlementRefreshDeps,
): Promise<EntitlementRefreshResult> {
  const now = (deps.now ?? (() => new Date()))();
  const cached = await store.read().catch(() => null);
  // Conditional request only when the cached row is this owner's;
  // another owner's ETag must not validate this owner's payload.
  const etag =
    cached && cached.ownerUserId === deps.ownerUserId ? cached.etag : null;
  let response: { data: unknown; status: number; headers?: Headers };
  try {
    response = await getEntitlements({
      token: deps.token ?? undefined,
      fetchFn: deps.fetchFn,
      baseUrl: deps.baseUrl,
      headers: etag ? { 'if-none-match': etag } : undefined,
    } as MutatorOptions as RequestInit);
  } catch {
    // Airplane mode / no server: cache + grace keep serving.
    return { status: 'offline' };
  }
  if (response.status === 304 && cached) {
    await store.touch(now.toISOString());
    return { status: 'not-modified', version: cached.entitlements.version };
  }
  if (response.status === 401) {
    // Invalid/revoked token: keep the cache; session revalidation
    // owns clearing local auth state, not this refresh.
    return { status: 'unauthorized' };
  }
  if (response.status !== 200) {
    return {
      status: 'error',
      message: `Entitlements request failed (${response.status}).`,
    };
  }
  const parsed = entitlementsSchema.safeParse(response.data);
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Entitlements response did not match the contract.',
    };
  }
  await store.write({
    entitlements: parsed.data,
    ownerUserId: deps.ownerUserId,
    fetchedAt: now.toISOString(),
    etag: response.headers?.get('etag') ?? null,
  });
  return { status: 'updated', version: parsed.data.version };
}
