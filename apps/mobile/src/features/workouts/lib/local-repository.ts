import type { SQLiteDatabase } from 'expo-sqlite';
import { createCachedAsync } from '../../../db/cached-async';
import { getLocalSqlite } from '../../../db/client';
import {
  createSqliteWorkoutRepository,
  type SqliteWorkoutRepository,
  type WorkoutsSqliteDb,
} from './sqlite-repository';

/**
 * The store's view of a SQLite handle: the one connection from `db/client.ts`,
 * or the connection an exclusive transaction hands back. Both speak the same
 * methods, so a transaction body is written once.
 */
function fromHandle(handle: SQLiteDatabase): WorkoutsSqliteDb {
  return {
    execAsync: (sql) => handle.execAsync(sql),
    runAsync: (sql, params) => handle.runAsync(sql, [...params] as never[]),
    getAllAsync: (sql, params) =>
      handle.getAllAsync(sql, [...(params ?? [])] as never[]),
    getFirstAsync: (sql, params) =>
      handle.getFirstAsync(sql, [...(params ?? [])] as never[]),
    // The handle this store is given is the connection-queued one
    // (`db/sqlite.ts`), whose transaction body receives the direct handle that
    // bypasses the queue. The raw expo type declares no argument, so the shape
    // is named here rather than the call being cast at the seam.
    withTransactionAsync: (task) =>
      (
        handle as unknown as {
          withTransactionAsync(
            run: (txn: SQLiteDatabase) => Promise<void>,
          ): Promise<void>;
        }
      ).withTransactionAsync((txn) => task(fromHandle(txn))),
  };
}

/**
 * Default Workout/History data path (Slice 5, #13): the SQLite
 * workout store on the migrated local DB (source of truth, migration
 * v5). No network is awaited; an active workout survives app kill and
 * relaunch because it is read back from these tables alone. The same
 * repository is the exercise picker source: it reads the Slice 3
 * `exercises` table (migration v4) owner-scoped, so the picker joins
 * the catalog once v4 and v5 are both applied. A failed open is not
 * cached: the next call retries (see db/cached-async).
 */
export const getLocalWorkoutRepository: () => Promise<SqliteWorkoutRepository> =
  createCachedAsync(async () => {
    const sqlite = await getLocalSqlite();
    const repository = createSqliteWorkoutRepository(fromHandle(sqlite));
    await repository.ensureSchema();
    return repository;
  });
