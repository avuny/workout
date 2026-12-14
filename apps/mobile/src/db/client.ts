import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import * as SQLite from 'expo-sqlite';
import { createCachedAsync } from './cached-async';
import { applyLocalMigrations } from './migrations';
import * as schema from './schema';

/**
 * Opens (once) the raw local SQLite database and applies pending
 * migrations. Feature repositories that speak SQL directly (e.g. the
 * workouts store (Slice 5 #13), exercises catalog (Slice 3 #11)
 * and workout-templates store (Slice 6 #14) use this; it is the
 * same database file and connection lifecycle as getLocalDb().
 * A failed open is not cached: the next call retries (see
 * cached-async).
 */
export const getLocalSqlite: () => Promise<SQLite.SQLiteDatabase> =
  createCachedAsync(async () => {
    const sqlite = await SQLite.openDatabaseAsync('workout.db');
    await applyLocalMigrations(sqlite);
    return sqlite;
  });

/** Opens (once) the local Drizzle DB and applies pending migrations. */
export const getLocalDb: () => Promise<ExpoSQLiteDatabase<typeof schema>> =
  createCachedAsync(async () => drizzle(await getLocalSqlite(), { schema }));
