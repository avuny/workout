import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { createCachedAsync } from './cached-async';
import * as schema from './schema';
import { getLocalSqlite } from './sqlite';

export { getLocalSqlite };

/** Opens (once) the local Drizzle DB and applies pending migrations.
 *
 * The connection itself is opened in `sqlite.ts`, the one place `workout.db` is
 * opened. It is a separate module so that a caller needing only a raw handle
 * (the onboarding cache) does not pull Drizzle - and Drizzle's deep import of
 * `expo-sqlite/build/SQLiteDatabase` - into its module graph, which is what
 * broke a test that mocks `expo-sqlite` once the cache started sharing the
 * connection (#240).
 */
export const getLocalDb: () => Promise<ExpoSQLiteDatabase<typeof schema>> =
  createCachedAsync(async () => drizzle(await getLocalSqlite(), { schema }));
