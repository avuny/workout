import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import * as SQLite from 'expo-sqlite';
import { applyLocalMigrations } from './migrations';
import * as schema from './schema';

let cached: Promise<ExpoSQLiteDatabase<typeof schema>> | null = null;

/** Opens (once) the local Drizzle DB and applies pending migrations. */
export function getLocalDb(): Promise<ExpoSQLiteDatabase<typeof schema>> {
  cached ??= (async () => {
    const sqlite = await SQLite.openDatabaseAsync('workout.db');
    await applyLocalMigrations(sqlite);
    return drizzle(sqlite, { schema });
  })();
  return cached;
}
