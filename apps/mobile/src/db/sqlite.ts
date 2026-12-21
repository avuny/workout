import * as SQLite from 'expo-sqlite';
import { createCachedAsync } from './cached-async';
import { applyLocalMigrations } from './migrations';
import { queueHandle } from './connection-queue';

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
/**
 * The handle every module is given: same connection, every statement through one
 * queue. A proxy rather than a hand-built object so that whatever else a caller
 * reaches for (drizzle's driver does) still works.
 */
function serializeConnection(
  db: SQLite.SQLiteDatabase,
): SQLite.SQLiteDatabase {
  // A proxy rather than a hand-built object so that whatever else a caller
  // reaches for - drizzle's driver does - still works.
  const queued = queueHandle(db, [
    'execAsync',
    'runAsync',
    'getAllAsync',
    'getFirstAsync',
  ]);
  return new Proxy(db, {
    get(target, property, receiver) {
      const own = Reflect.get(queued as unknown as object, property);
      return own === undefined ? Reflect.get(target, property, receiver) : own;
    },
  });
}

export const getLocalSqlite: () => Promise<SQLite.SQLiteDatabase> =
  createCachedAsync(async () => {
    const sqlite = await SQLite.openDatabaseAsync('workout.db');
    // Every statement goes through the connection queue (#292), and a
    // transaction holds that queue for its whole body - so no statement from
    // anywhere can arrive inside a write transaction, and the store runs its
    // transactions on THIS connection rather than a second one. Five seconds is
    // longer than any write here takes and short enough that a stuck lock still
    // surfaces.
    await sqlite.execAsync('PRAGMA busy_timeout = 5000;');
    await applyLocalMigrations(sqlite);
    return serializeConnection(sqlite);
  });
