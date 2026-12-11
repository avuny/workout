import * as SQLite from 'expo-sqlite';
import { CAROUSEL_STORAGE_KEY, type CarouselStorage } from './carousel';
import { sqliteCarouselStorage, type CacheDb } from './cache-storage';

/**
 * Expo binding for the cache: opens the app's local database file (the same one
 * the auth tables live in) and adapts it to the two calls the cache needs.
 * Kept apart from `cache-storage.ts` so the SQL can be tested without loading
 * the native module.
 */
export async function expoCacheDb(): Promise<CacheDb> {
  const db = await SQLite.openDatabaseAsync('workout.db');
  return {
    async run(sql, params = []) {
      await db.runAsync(sql, params);
    },
    async first<T>(sql: string, params: (string | number | null)[] = []) {
      return (await db.getFirstAsync<T>(sql, params)) ?? null;
    },
  };
}

export async function expoCarouselStorage(): Promise<CarouselStorage> {
  return sqliteCarouselStorage(await expoCacheDb());
}

export { CAROUSEL_STORAGE_KEY };
