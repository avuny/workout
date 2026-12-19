import { getLocalSqlite } from '../../db/sqlite';
import { CAROUSEL_STORAGE_KEY, type CarouselStorage } from './carousel';
import {
  cacheDbFrom,
  sqliteCarouselStorage,
  type CacheDb,
} from './cache-storage';

/**
 * Expo binding for the cache: adapts the app's one local database connection
 * (the same one the auth and workout tables live in) to the two calls the cache
 * needs. It never opens the file itself - see `cacheDbFrom` for why a second
 * connection breaks writes (#240).
 *
 * Kept apart from `cache-storage.ts` so the SQL can be tested without loading
 * the native module.
 */
export async function expoCacheDb(): Promise<CacheDb> {
  const db = await getLocalSqlite();
  return cacheDbFrom({
    runAsync: (sql, params = []) => db.runAsync(sql, params),
    getFirstAsync: <T>(sql: string, params: (string | number | null)[] = []) =>
      db.getFirstAsync<T>(sql, params),
  });
}

export async function expoCarouselStorage(): Promise<CarouselStorage> {
  return sqliteCarouselStorage(await expoCacheDb());
}

export { CAROUSEL_STORAGE_KEY };
