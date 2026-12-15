import type { Entitlements } from '@avuny/workout-contracts';
import { getLocalSqlite } from '../db/client';
import { createCachedAsync } from '../db/cached-async';
import { expoSecureTokenStore, loadLocalSession } from '../features/auth';
import { refreshEntitlements, type EntitlementRefreshResult } from './api';
import { resolveEffectiveEntitlements } from './cache';
import {
  createEntitlementCacheStore,
  type EntitlementCacheStore,
} from './store';

/**
 * Default entitlement data path (Slice 7, #15 step 6): the SQLite
 * cache store (migration v9) on the migrated local DB. Reads are
 * local only and never wait on the network; the launch/foreground
 * refresh updates the cache in the background.
 */
export const getLocalEntitlementStore: () => Promise<EntitlementCacheStore> =
  createCachedAsync(async () => {
    const sqlite = await getLocalSqlite();
    const store = createEntitlementCacheStore({
      execAsync: (sql) => sqlite.execAsync(sql),
      runAsync: (sql, params) => sqlite.runAsync(sql, [...params] as never[]),
      getFirstAsync: (sql, params) =>
        sqlite.getFirstAsync(sql, [...(params ?? [])] as never[]),
    });
    await store.ensureSchema();
    return store;
  });

/**
 * Entitlements to enforce for `ownerUserId` (explicit null =
 * guest; omitted resolves the local session). No cache, another
 * owner's cache, an expired override, or a past-grace cache all
 * fall back to guest/default limits — never a lockout.
 */
export async function loadEffectiveEntitlements(
  ownerUserId?: string | null,
  now: Date = new Date(),
): Promise<Entitlements> {
  const owner =
    ownerUserId === undefined
      ? ((await loadLocalSession().catch(() => null))?.userId ?? null)
      : ownerUserId;
  const store = await getLocalEntitlementStore();
  const cached = await store.read().catch(() => null);
  return resolveEffectiveEntitlements(cached, owner, now).entitlements;
}

/**
 * Launch/foreground refresh: fetch effective entitlements for the
 * current session (guest when signed out) into the cache. Never
 * throws and never blocks UI; offline keeps cache + grace.
 */
export async function refreshEntitlementsOnLaunch(): Promise<EntitlementRefreshResult> {
  try {
    const [store, session, tokens] = await Promise.all([
      getLocalEntitlementStore(),
      loadLocalSession().catch(() => null),
      expoSecureTokenStore().catch(() => null),
    ]);
    const token = session && tokens ? await tokens.get().catch(() => null) : null;
    return await refreshEntitlements(store, {
      token,
      ownerUserId: session?.userId ?? null,
    });
  } catch {
    return { status: 'offline' };
  }
}
