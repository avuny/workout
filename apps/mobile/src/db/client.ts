import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import * as SQLite from 'expo-sqlite';
import { applyLocalMigrations } from './migrations';
import * as schema from './schema';

let cachedSqlite: Promise<SQLite.SQLiteDatabase> | null = null;
let cached: Promise<ExpoSQLiteDatabase<typeof schema>> | null = null;

/**
 * Opens (once) the raw local SQLite database and applies pending
 * migrations. Feature repositories that speak SQL directly (e.g. the
 * exercises catalog store, Slice 3 #11, and the workout-templates
 * store, Slice 6 #14) use this; it is the same
 * database file and connection lifecycle as getLocalDb().
 */
export function getLocalSqlite(): Promise<SQLite.SQLiteDatabase> {
  cachedSqlite ??= (async () => {
    const sqlite = await SQLite.openDatabaseAsync('workout.db');
    await applyLocalMigrations(sqlite);
    return sqlite;
  })();
  return cachedSqlite;
}

/** Opens (once) the local Drizzle DB and applies pending migrations. */
export function getLocalDb(): Promise<ExpoSQLiteDatabase<typeof schema>> {
  cached ??= (async () => drizzle(await getLocalSqlite(), { schema }))();
  return cached;
}
