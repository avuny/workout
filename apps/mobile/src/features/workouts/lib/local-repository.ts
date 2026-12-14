import { createCachedAsync } from '../../../db/cached-async';
import { getLocalSqlite } from '../../../db/client';
import {
  createSqliteWorkoutRepository,
  type SqliteWorkoutRepository,
} from './sqlite-repository';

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
    const repository = createSqliteWorkoutRepository({
      execAsync: (sql) => sqlite.execAsync(sql),
      runAsync: (sql, params) => sqlite.runAsync(sql, [...params] as never[]),
      getAllAsync: (sql, params) =>
        sqlite.getAllAsync(sql, [...(params ?? [])] as never[]),
      getFirstAsync: (sql, params) =>
        sqlite.getFirstAsync(sql, [...(params ?? [])] as never[]),
      withTransactionAsync: (task) => sqlite.withTransactionAsync(task),
    });
    await repository.ensureSchema();
    return repository;
  });
