import { getLocalSqlite } from '../../../db/client';
import {
  createSqliteExerciseRepository,
  type SqliteExerciseRepository,
} from './sqlite-repository';

let cached: Promise<SqliteExerciseRepository> | null = null;

/**
 * The exercise store's surface over one connection handle: used for the
 * connection itself and for the direct handle a transaction body receives. A
 * statement on the queued connection from inside a transaction would wait for
 * the queue the transaction is holding (#292).
 */
function handleFrom(
  sqlite: Awaited<ReturnType<typeof getLocalSqlite>>,
): Parameters<typeof createSqliteExerciseRepository>[0] {
  return {
    execAsync: (sql) => sqlite.execAsync(sql),
    runAsync: (sql, params) => sqlite.runAsync(sql, [...params] as never[]),
    getAllAsync: (sql, params) =>
      sqlite.getAllAsync(sql, [...(params ?? [])] as never[]),
    getFirstAsync: (sql, params) =>
      sqlite.getFirstAsync(sql, [...(params ?? [])] as never[]),
    withTransactionAsync: (task) =>
      (
        sqlite.withTransactionAsync as unknown as (
          body: (tx: Awaited<ReturnType<typeof getLocalSqlite>>) => Promise<void>,
        ) => Promise<void>
      )((tx) => task(handleFrom(tx))),
  };
}

/**
 * Default Exercises data path (Slice 3, #11): the SQLite catalog
 * store on the migrated local DB (source of truth), seeded once from
 * the bundled catalog on first launch. No network is awaited; catalog
 * deltas apply in the background once the server catalog lands.
 */
export function getLocalExerciseRepository(): Promise<SqliteExerciseRepository> {
  cached ??= (async () => {
    const sqlite = await getLocalSqlite();
    const repository = createSqliteExerciseRepository(handleFrom(sqlite));
    await repository.ensureSchema();
    await repository.ensureCatalogSeeded(new Date().toISOString());
    return repository;
  })();
  return cached;
}
