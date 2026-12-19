import * as SQLite from 'expo-sqlite';
import { createCachedAsync } from './cached-async';
import { applyLocalMigrations } from './migrations';

/**
 * THE ONLY PLACE `workout.db` IS OPENED. Every repository, the Drizzle client
 * and every adapter (including the onboarding cache) is handed this
 * connection; nothing else calls `SQLite.openDatabaseAsync`.
 *
 * This is structural, not a convention: a second connection to the same file
 * makes a write transaction fail, because a write transaction is exclusive per
 * file, not per connection - the second connection's `BEGIN` is rejected with
 * "cannot start a transaction within a transaction" while the store holds one,
 * and the rollback then reports "cannot rollback - no transaction is active"
 * (#240, a device-only failure the unit suite could not see). `single-connection
 * .test.ts` fails on a second call site by name.
 *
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
    // A write transaction runs on its own connection (expo-sqlite's
    // `withExclusiveTransactionAsync`), so a read that arrives on this one
    // while a write commits would otherwise fail at once with "database is
    // locked". Five seconds is longer than any write here takes and short
    // enough that a stuck lock still surfaces.
    await sqlite.execAsync('PRAGMA busy_timeout = 5000;');
    await applyLocalMigrations(sqlite);
    return sqlite;
  });
