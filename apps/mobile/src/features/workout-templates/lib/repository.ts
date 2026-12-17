import type { WorkoutTemplate } from '../types';
import { listWorkoutTemplates } from './template';

/**
 * Local template data access. Screens read and write through this
 * interface only. Every operation is scoped by `ownerUserId`
 * (`null` is the guest-local owner) so another account's templates on
 * a shared device never list, open, count toward `max-templates`, or
 * get overwritten.
 *
 * Child-diff contract: `save` persists the whole aggregate in one
 * transaction — live children upsert by id, children absent from the
 * aggregate (or carrying `deletedAt`) tombstone rather than vanish,
 * so sync (Slice 8, LWW per record) sees deletions. `remove`
 * tombstones the template and its children; nothing hard-deletes a
 * synced row.
 *
 * The default implementation is the SQLite store
 * (`sqlite-repository.ts` via `local-repository.ts`) on migration
 * v6, allocated to agent-021 on issue #18 and appended to
 * `LOCAL_MIGRATIONS` under the C-for-wiring grant (#18 comment
 * 7670264506). The in-memory implementation below remains for
 * tests and previews only; it is not the acceptance-demo data
 * path: the demo runs on the local DB.
 */
/**
 * Reject duplicate child ids inside one aggregate: upserts by id
 * would silently collapse two exercises/sets into one row.
 */
export function assertUniqueChildIds(template: WorkoutTemplate): void {
  const exerciseIds = new Set<string>();
  const setIds = new Set<string>();
  for (const exercise of template.exercises) {
    if (exerciseIds.has(exercise.id)) {
      throw new Error('Duplicate template exercise id in one save.');
    }
    exerciseIds.add(exercise.id);
    for (const set of exercise.sets) {
      if (setIds.has(set.id)) {
        throw new Error('Duplicate template set id in one save.');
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
 * template. Both stores enforce it at the `save` boundary.
 */
export function assertTombstoneHierarchy(template: WorkoutTemplate): void {
  for (const exercise of template.exercises) {
    if (template.deletedAt !== null && exercise.deletedAt === null) {
      throw new Error(
        'A deleted template cannot hold a live template exercise.',
      );
    }
    if (exercise.deletedAt === null) continue;
    for (const set of exercise.sets) {
      if (set.deletedAt === null) {
        throw new Error(
          'A deleted template exercise cannot hold a live template set.',
        );
      }
    }
  }
}

export interface WorkoutTemplateRepository {
  list(ownerUserId: string | null): Promise<WorkoutTemplate[]>;
  get(ownerUserId: string | null, id: string): Promise<WorkoutTemplate | null>;
  save(template: WorkoutTemplate): Promise<WorkoutTemplate>;
  /**
   * Tombstones the template and its children. Idempotent: removing an
   * already-deleted template is a no-op and never re-stamps the
   * tombstone, so per-record sync keeps the original deletion time.
   * Children tombstoned earlier keep both timestamps too.
   */
  remove(
    ownerUserId: string | null,
    id: string,
    deletedAt: string,
  ): Promise<void>;
  count(ownerUserId: string | null): Promise<number>;
  /**
   * Inserts the shipped example templates (#158) if they are not already
   * there, and returns how many templates it inserted. Idempotent: the rows
   * carry deterministic ids and an existing id is left untouched, so a second
   * launch writes nothing and never overwrites an edit.
   */
  ensureExamplesSeeded(now: string): Promise<number>;
}

export function createInMemoryWorkoutTemplateRepository(
  seed: readonly WorkoutTemplate[] = [],
): WorkoutTemplateRepository {
  const rows = new Map(seed.map((template) => [template.id, template]));
  return {
    async list(ownerUserId) {
      return listWorkoutTemplates([...rows.values()], ownerUserId);
    },
    async get(ownerUserId, id) {
      const template = rows.get(id);
      return template &&
        template.deletedAt === null &&
        (template.isExample || template.ownerUserId === ownerUserId)
        ? template
        : null;
    },
    async save(template) {
      if (template.isExample) {
        throw new Error('Example templates are read-only.');
      }
      assertUniqueChildIds(template);
      assertTombstoneHierarchy(template);
      const existing = rows.get(template.id);
      // Parity with the SQLite store (agent-020 review of PR #22 at
      // `4e7d61e`): a seeded example has `ownerUserId: null`, so the
      // owner check alone would let a guest save convert it into a
      // guest-owned template. The existing row being an example is
      // what makes it read-only.
      if (existing?.isExample) {
        throw new Error('Example templates are read-only.');
      }
      if (existing && existing.ownerUserId !== template.ownerUserId) {
        throw new Error('A template can only be saved by its owner.');
      }
      if (
        existing &&
        existing.deletedAt !== null &&
        template.deletedAt === null
      ) {
        throw new Error('A deleted template cannot be saved back to life.');
      }
      // Parity with the SQLite store: child ids must already belong
      // to this template/exercise, and a tombstoned child cannot be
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
      for (const exercise of template.exercises) {
        const stored = storedExercises.get(exercise.id);
        if (stored && stored.templateId !== template.id) {
          throw new Error('A template exercise belongs to another template.');
        }
        if (
          stored &&
          stored.deletedAt !== null &&
          exercise.deletedAt === null
        ) {
          throw new Error(
            'A deleted template exercise cannot be saved back to life.',
          );
        }
        for (const set of exercise.sets) {
          const storedSet = storedSets.get(set.id);
          if (storedSet && storedSet.templateExerciseId !== exercise.id) {
            throw new Error('A template set belongs to another exercise.');
          }
          if (
            storedSet &&
            storedSet.deletedAt !== null &&
            set.deletedAt === null
          ) {
            throw new Error(
              'A deleted template set cannot be saved back to life.',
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
              deletedAt: template.updatedAt,
              updatedAt: template.updatedAt,
            }
          : row;
      const keptExerciseIds = new Set(template.exercises.map((e) => e.id));
      const exercises = template.exercises.map((exercise) => {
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
      rows.set(template.id, {
        ...template,
        exercises: [...exercises, ...droppedExercises],
      });
      return template;
    },
    async remove(ownerUserId, id, deletedAt) {
      const template = rows.get(id);
      if (
        !template ||
        template.isExample ||
        template.deletedAt !== null ||
        template.ownerUserId !== ownerUserId
      )
        return;
      rows.set(id, {
        ...template,
        deletedAt,
        updatedAt: deletedAt,
        exercises: template.exercises.map((exercise) => ({
          ...exercise,
          deletedAt: exercise.deletedAt ?? deletedAt,
          updatedAt:
            exercise.deletedAt === null ? deletedAt : exercise.updatedAt,
          sets: exercise.sets.map((set) => ({
            ...set,
            deletedAt: set.deletedAt ?? deletedAt,
            updatedAt: set.deletedAt === null ? deletedAt : set.updatedAt,
          })),
        })),
      });
    },
    async ensureExamplesSeeded() {
      // The in-memory repository is a test double with hand-built rows; the
      // shipped examples are the SQLite store's, so there is nothing to seed.
      return 0;
    },

    async count(ownerUserId) {
      // Examples never count toward the max-templates limit.
      return listWorkoutTemplates([...rows.values()], ownerUserId).filter(
        (template) => !template.isExample,
      ).length;
    },
  };
}
