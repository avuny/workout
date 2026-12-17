import { getLocalSqlite } from '../../../db/client';
import { getLocalExerciseRepository } from '../../exercises/lib/local-repository';
import type { WorkoutTemplateRepository } from './repository';
import { createSqliteWorkoutTemplateRepository } from './sqlite-repository';

let cached: Promise<WorkoutTemplateRepository> | null = null;

/**
 * Default Quick start data path (Slice 6, #14): the SQLite template
 * store on the migrated local DB (source of truth; migration v6
 * appended to `LOCAL_MIGRATIONS` under avuny's C-for-wiring grant,
 * #18 comment 7670264506). No network is awaited; sync is
 * background and entitlement-gated (Slice 8).
 */
export function getLocalWorkoutTemplateRepository(): Promise<WorkoutTemplateRepository> {
  cached ??= (async () => {
    const sqlite = await getLocalSqlite();
    const repository = createSqliteWorkoutTemplateRepository({
      execAsync: (sql) => sqlite.execAsync(sql),
      runAsync: (sql, params) => sqlite.runAsync(sql, [...params] as never[]),
      getAllAsync: (sql, params) =>
        sqlite.getAllAsync(sql, [...params] as never[]),
      getFirstAsync: (sql, params) =>
        sqlite.getFirstAsync(sql, [...params] as never[]),
      withTransactionAsync: (task) => sqlite.withTransactionAsync(task),
    });
    // The shipped examples reference catalog exercises by id, so the catalog
    // seed lands first: `workout_template_exercises.exercise_id` is a foreign
    // key into `exercises` (#158).
    await getLocalExerciseRepository();
    await repository.ensureExamplesSeeded(new Date().toISOString());
    return repository;
  })();
  return cached;
}
