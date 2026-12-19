import { type CarouselStorage } from './carousel';

/** The two calls the cache needs, so the SQL can be tested without a device. */
export interface CacheDb {
  run(sql: string, params?: (string | number | null)[]): Promise<void>;
  first<T>(sql: string, params?: (string | number | null)[]): Promise<T | null>;
}

/**
 * The two calls the cache needs *from a connection it does not own*. The store
 * opens `workout.db` once (`src/db/client.ts`); the cache is handed that
 * connection rather than opening a second one, because a write transaction is
 * exclusive per file: a second connection's `BEGIN` is rejected with "cannot
 * start a transaction within a transaction" while the store holds one, and the
 * rollback then fails with "cannot rollback - no transaction is active" (#240).
 */
export interface CacheDbHandle {
  runAsync(sql: string, params?: (string | number | null)[]): Promise<unknown>;
  getFirstAsync<T>(
    sql: string,
    params?: (string | number | null)[],
  ): Promise<T | null>;
}

/** Adapts a handle the caller owns (the store's connection) to `CacheDb`. */
export function cacheDbFrom(handle: CacheDbHandle): CacheDb {
  return {
    async run(sql, params = []) {
      await handle.runAsync(sql, params);
    },
    async first<T>(sql: string, params: (string | number | null)[] = []) {
      return (await handle.getFirstAsync<T>(sql, params)) ?? null;
    },
  };
}

/**
 * Cache storage over the local SQLite file (`cache_entries`, migration v3).
 * Not user data, does not sync, and losing it only costs one network fetch.
 */
export function sqliteCarouselStorage(
  db: CacheDb,
  now: () => Date = () => new Date(),
): CarouselStorage {
  return {
    async getItem(key) {
      const row = await db.first<{ value: string }>(
        'SELECT value FROM cache_entries WHERE key = ?',
        [key],
      );
      return row?.value ?? null;
    },
    async setItem(key, value) {
      await db.run(
        `INSERT INTO cache_entries (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [key, value, now().toISOString()],
      );
    },
  };
}
