import { entitlementsSchema } from '@avuny/workout-contracts';
import type { CachedEntitlements } from './cache';

/**
 * SQLite entitlement cache store (Slice 7, #15 step 6): one
 * singleton row holding the last effective-entitlements payload
 * the server issued, who it was fetched for, when, and its ETag.
 * Local DB is the source of truth on device; screens gate on this
 * row (through cache.ts policy) and never wait on the network.
 *
 * Migration version v9 was allocated to agent-019 for this cache
 * by avuny on #15 (comments 7738743873/7738770896; #18 comment
 * 7738743142: v8 = sync foundation, append v9, do not renumber).
 * `src/db/migrations.ts` appends this SQL unchanged by reference
 * so the tested SQL and the shipped SQL cannot drift. The table
 * is device-local cache, not a synced entity: the Slice 8 outbox
 * triggers do not capture it.
 */
export const ENTITLEMENT_CACHE_MIGRATION_VERSION = 9;

export const ENTITLEMENT_CACHE_MIGRATION_V9_SQL = `
CREATE TABLE IF NOT EXISTS entitlement_cache (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  owner_user_id TEXT,
  payload TEXT NOT NULL,
  etag TEXT,
  fetched_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

/** The expo-sqlite subset this store needs; tests adapt node:sqlite. */
export interface EntitlementCacheDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: readonly unknown[]): Promise<unknown>;
  getFirstAsync<T>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<T | null>;
}

export interface EntitlementCacheStore {
  /** Creates the v9 table if absent; safe on every launch. */
  ensureSchema(): Promise<void>;
  /**
   * The cached row, or null when absent or corrupt. A payload that
   * no longer matches the contracts schema is treated as no cache
   * (guest/default fallback), never thrown into a screen.
   */
  read(): Promise<CachedEntitlements | null>;
  /** Replaces the singleton row (one owner payload at a time). */
  write(cached: CachedEntitlements): Promise<void>;
  /** Stamps a 304 revalidation: same payload, grace restarts. */
  touch(fetchedAt: string): Promise<void>;
  clear(): Promise<void>;
}

interface CacheRow {
  owner_user_id: string | null;
  payload: string;
  etag: string | null;
  fetched_at: string;
}

export function createEntitlementCacheStore(
  db: EntitlementCacheDb,
): EntitlementCacheStore {
  return {
    async ensureSchema() {
      await db.execAsync(ENTITLEMENT_CACHE_MIGRATION_V9_SQL);
    },
    async read() {
      const row = await db.getFirstAsync<CacheRow>(
        'SELECT owner_user_id, payload, etag, fetched_at FROM entitlement_cache WHERE id = 1;',
      );
      if (!row) return null;
      let payload: unknown;
      try {
        payload = JSON.parse(row.payload);
      } catch {
        return null;
      }
      const parsed = entitlementsSchema.safeParse(payload);
      if (!parsed.success) return null;
      return {
        entitlements: parsed.data,
        ownerUserId: row.owner_user_id,
        fetchedAt: row.fetched_at,
        etag: row.etag,
      };
    },
    async write(cached) {
      await db.runAsync(
        `INSERT INTO entitlement_cache
           (id, owner_user_id, payload, etag, fetched_at, updated_at)
         VALUES (1, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           owner_user_id = excluded.owner_user_id,
           payload = excluded.payload,
           etag = excluded.etag,
           fetched_at = excluded.fetched_at,
           updated_at = excluded.updated_at;`,
        [
          cached.ownerUserId,
          JSON.stringify(cached.entitlements),
          cached.etag,
          cached.fetchedAt,
          cached.fetchedAt,
        ],
      );
    },
    async touch(fetchedAt) {
      await db.runAsync(
        'UPDATE entitlement_cache SET fetched_at = ?, updated_at = ? WHERE id = 1;',
        [fetchedAt, fetchedAt],
      );
    },
    async clear() {
      await db.runAsync('DELETE FROM entitlement_cache WHERE id = 1;', []);
    },
  };
}
