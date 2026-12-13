import { getLocalSqlite } from '../../../db/client';
import type { ExerciseRepository } from './repository';
import { createSqliteExerciseRepository } from './sqlite-repository';

let cached: Promise<ExerciseRepository> | null = null;

/**
 * Default Exercises data path (Slice 3, #11): the SQLite catalog
 * store on the migrated local DB (source of truth), seeded once from
 * the bundled catalog on first launch. No network is awaited; catalog
 * deltas apply in the background once the server catalog lands.
 */
export function getLocalExerciseRepository(): Promise<ExerciseRepository> {
  cached ??= (async () => {
    const sqlite = await getLocalSqlite();
    const repository = createSqliteExerciseRepository({
      execAsync: (sql) => sqlite.execAsync(sql),
      runAsync: (sql, params) => sqlite.runAsync(sql, [...params] as never[]),
      getAllAsync: (sql, params) =>
        sqlite.getAllAsync(sql, [...(params ?? [])] as never[]),
      getFirstAsync: (sql, params) =>
        sqlite.getFirstAsync(sql, [...(params ?? [])] as never[]),
      withTransactionAsync: (task) => sqlite.withTransactionAsync(task),
    });
    await repository.ensureSchema();
    await repository.ensureCatalogSeeded(new Date().toISOString());
    return repository;
  })();
  return cached;
}
