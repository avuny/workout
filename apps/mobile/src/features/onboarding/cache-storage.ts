import { type CarouselStorage } from './carousel';

/** The two calls the cache needs, so the SQL can be tested without a device. */
export interface CacheDb {
  run(sql: string, params?: (string | number | null)[]): Promise<void>;
  first<T>(sql: string, params?: (string | number | null)[]): Promise<T | null>;
}

/**
 * Cache storage over the local SQLite file (`cache_entries`, migration v3).
 * Not user data, does not sync, and losing it only costs one network fetch.
 */
export function sqliteCarouselStorage(db: CacheDb, now: () => Date = () => new Date()): CarouselStorage {
  return {
    async getItem(key) {
      const row = await db.first<{ value: string }>('SELECT value FROM cache_entries WHERE key = ?', [key]);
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
