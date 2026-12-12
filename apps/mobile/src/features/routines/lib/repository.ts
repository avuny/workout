import type { Routine } from '../types';
import { listRoutines } from './routine';

/**
 * Local routine data access. Screens read and write through this
 * interface only, so the SQLite implementation can replace the
 * interim in-memory implementation without touching screens or logic.
 *
 * Interim implementation below is in memory because the mobile DB
 * migration version for the routines tables is allocated on issue
 * #18 and has not been granted yet; writing the migration before
 * allocation would break the dependency guardrail. This is not the
 * acceptance-demo data path: the demo runs on the local DB.
 */
export interface RoutineRepository {
  list(): Promise<Routine[]>;
  get(id: string): Promise<Routine | null>;
  save(routine: Routine): Promise<Routine>;
  /** Tombstones the routine; never hard-deletes a synced row. */
  remove(id: string, deletedAt: string): Promise<void>;
  count(): Promise<number>;
}

export function createInMemoryRoutineRepository(
  seed: readonly Routine[] = [],
): RoutineRepository {
  const rows = new Map(seed.map((routine) => [routine.id, routine]));
  return {
    async list() {
      return listRoutines([...rows.values()]);
    },
    async get(id) {
      const routine = rows.get(id);
      return routine && routine.deletedAt === null ? routine : null;
    },
    async save(routine) {
      rows.set(routine.id, routine);
      return routine;
    },
    async remove(id, deletedAt) {
      const routine = rows.get(id);
      if (!routine) return;
      rows.set(id, {
        ...routine,
        deletedAt,
        updatedAt: deletedAt,
        exercises: routine.exercises.map((exercise) => ({
          ...exercise,
          deletedAt,
          updatedAt: deletedAt,
          sets: exercise.sets.map((set) => ({
            ...set,
            deletedAt,
            updatedAt: deletedAt,
          })),
        })),
      });
    },
    async count() {
      return listRoutines([...rows.values()]).length;
    },
  };
}
