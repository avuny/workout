import type { Routine } from '../types';
import { listRoutines } from './routine';

/**
 * Local routine data access. Screens read and write through this
 * interface only. Every operation is scoped by `ownerUserId`
 * (`null` is the guest-local owner) so another account's routines on
 * a shared device never list, open, count toward `max-routines`, or
 * get overwritten.
 *
 * Child-diff contract: `save` persists the whole aggregate in one
 * transaction — live children upsert by id, children absent from the
 * aggregate (or carrying `deletedAt`) tombstone rather than vanish,
 * so sync (Slice 8, LWW per record) sees deletions. `remove`
 * tombstones the routine and its children; nothing hard-deletes a
 * synced row.
 *
 * The SQLite implementation is staged in `sqlite-repository.ts`
 * with the allocated migration v6 SQL, mirroring agent-019/agent-020
 * staging: it appends to `LOCAL_MIGRATIONS` unchanged once PR #19
 * (and v4/v5 ahead of it) lands on `dev`. The in-memory
 * implementation below remains the interim screen default and is
 * not the acceptance-demo data path.
 */
export interface RoutineRepository {
  list(ownerUserId: string | null): Promise<Routine[]>;
  get(ownerUserId: string | null, id: string): Promise<Routine | null>;
  save(routine: Routine): Promise<Routine>;
  /** Tombstones the routine and its children. */
  remove(
    ownerUserId: string | null,
    id: string,
    deletedAt: string,
  ): Promise<void>;
  count(ownerUserId: string | null): Promise<number>;
}

export function createInMemoryRoutineRepository(
  seed: readonly Routine[] = [],
): RoutineRepository {
  const rows = new Map(seed.map((routine) => [routine.id, routine]));
  return {
    async list(ownerUserId) {
      return listRoutines([...rows.values()], ownerUserId);
    },
    async get(ownerUserId, id) {
      const routine = rows.get(id);
      return routine &&
        routine.deletedAt === null &&
        routine.ownerUserId === ownerUserId
        ? routine
        : null;
    },
    async save(routine) {
      const existing = rows.get(routine.id);
      if (existing && existing.ownerUserId !== routine.ownerUserId) {
        throw new Error('A routine can only be saved by its owner.');
      }
      rows.set(routine.id, routine);
      return routine;
    },
    async remove(ownerUserId, id, deletedAt) {
      const routine = rows.get(id);
      if (!routine || routine.ownerUserId !== ownerUserId) return;
      rows.set(id, {
        ...routine,
        deletedAt,
        updatedAt: deletedAt,
        exercises: routine.exercises.map((exercise) => ({
          ...exercise,
          deletedAt: exercise.deletedAt ?? deletedAt,
          updatedAt: deletedAt,
          sets: exercise.sets.map((set) => ({
            ...set,
            deletedAt: set.deletedAt ?? deletedAt,
            updatedAt: deletedAt,
          })),
        })),
      });
    },
    async count(ownerUserId) {
      return listRoutines([...rows.values()], ownerUserId).length;
    },
  };
}
