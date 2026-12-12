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
/**
 * Reject duplicate child ids inside one aggregate: upserts by id
 * would silently collapse two exercises/sets into one row.
 */
export function assertUniqueChildIds(routine: Routine): void {
  const exerciseIds = new Set<string>();
  const setIds = new Set<string>();
  for (const exercise of routine.exercises) {
    if (exerciseIds.has(exercise.id)) {
      throw new Error('Duplicate routine exercise id in one save.');
    }
    exerciseIds.add(exercise.id);
    for (const set of exercise.sets) {
      if (setIds.has(set.id)) {
        throw new Error('Duplicate routine set id in one save.');
      }
      setIds.add(set.id);
    }
  }
}

/**
 * Tombstone hierarchy invariant (agent-020 review of PR #22 at
 * `940b14d`): a tombstoned parent implies tombstoned children, so
 * Slice 8 sync reading rows per-record (LWW) never sees a live set
 * under a deleted exercise or a live exercise under a deleted
 * routine. Both stores enforce it at the `save` boundary.
 */
export function assertTombstoneHierarchy(routine: Routine): void {
  for (const exercise of routine.exercises) {
    if (routine.deletedAt !== null && exercise.deletedAt === null) {
      throw new Error('A deleted routine cannot hold a live routine exercise.');
    }
    if (exercise.deletedAt === null) continue;
    for (const set of exercise.sets) {
      if (set.deletedAt === null) {
        throw new Error(
          'A deleted routine exercise cannot hold a live routine set.',
        );
      }
    }
  }
}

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
      assertUniqueChildIds(routine);
      assertTombstoneHierarchy(routine);
      const existing = rows.get(routine.id);
      if (existing && existing.ownerUserId !== routine.ownerUserId) {
        throw new Error('A routine can only be saved by its owner.');
      }
      if (
        existing &&
        existing.deletedAt !== null &&
        routine.deletedAt === null
      ) {
        throw new Error('A deleted routine cannot be saved back to life.');
      }
      // Parity with the SQLite store: child ids must already belong
      // to this routine/exercise, and a tombstoned child cannot be
      // saved back to life.
      const storedExercises = new Map(
        [...rows.values()].flatMap((row) =>
          row.exercises.map((exercise) => [exercise.id, exercise] as const),
        ),
      );
      const storedSets = new Map(
        [...rows.values()].flatMap((row) =>
          row.exercises.flatMap((exercise) =>
            exercise.sets.map((set) => [set.id, set] as const),
          ),
        ),
      );
      for (const exercise of routine.exercises) {
        const stored = storedExercises.get(exercise.id);
        if (stored && stored.routineId !== routine.id) {
          throw new Error('A routine exercise belongs to another routine.');
        }
        if (
          stored &&
          stored.deletedAt !== null &&
          exercise.deletedAt === null
        ) {
          throw new Error(
            'A deleted routine exercise cannot be saved back to life.',
          );
        }
        for (const set of exercise.sets) {
          const storedSet = storedSets.get(set.id);
          if (storedSet && storedSet.routineExerciseId !== exercise.id) {
            throw new Error('A routine set belongs to another exercise.');
          }
          if (
            storedSet &&
            storedSet.deletedAt !== null &&
            set.deletedAt === null
          ) {
            throw new Error(
              'A deleted routine set cannot be saved back to life.',
            );
          }
        }
      }
      // Child diff, as in SQLite: children dropped from the
      // aggregate stay stored as tombstones, so a later re-save of
      // the old aggregate is rejected above instead of resurrecting
      // them.
      const tombstone = <
        T extends { deletedAt: string | null; updatedAt: string },
      >(
        row: T,
      ): T =>
        row.deletedAt === null
          ? {
              ...row,
              deletedAt: routine.updatedAt,
              updatedAt: routine.updatedAt,
            }
          : row;
      const keptExerciseIds = new Set(routine.exercises.map((e) => e.id));
      const exercises = routine.exercises.map((exercise) => {
        const keptSetIds = new Set(exercise.sets.map((set) => set.id));
        const droppedSets = (storedExercises.get(exercise.id)?.sets ?? [])
          .filter((set) => !keptSetIds.has(set.id))
          .map(tombstone);
        return { ...exercise, sets: [...exercise.sets, ...droppedSets] };
      });
      const droppedExercises = (existing?.exercises ?? [])
        .filter((exercise) => !keptExerciseIds.has(exercise.id))
        .map((exercise) =>
          tombstone({ ...exercise, sets: exercise.sets.map(tombstone) }),
        );
      rows.set(routine.id, {
        ...routine,
        exercises: [...exercises, ...droppedExercises],
      });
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
