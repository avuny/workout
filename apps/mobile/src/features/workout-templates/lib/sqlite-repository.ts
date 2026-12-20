import type {
  WorkoutTemplate,
  WorkoutTemplateExercise,
  WorkoutTemplateSet,
} from '../types';
import { EXAMPLE_TEMPLATES } from './example-seed';
import {
  assertTombstoneHierarchy,
  assertUniqueChildIds,
  type WorkoutTemplateRepository,
} from './repository';

/**
 * Migration v6 (allocated to agent-021 on issue #18, final) and
 * the real SQLite template repository. Under avuny's C-for-wiring
 * grant (#18 comment 7670264506) this SQL is appended unchanged to
 * `LOCAL_MIGRATIONS` as version 6 in `src/db/migrations.ts` (a test
 * pins the two copies identical), and the Quick start container
 * reads through this store via lib/local-repository.ts. Merge
 * order v3 -> v4 -> v5 -> v6 stands: v6 foreign keys reference
 * `exercises` (v4), so it must not merge ahead of v4/v5.
 *
 * Workout templates reference `exercises.id` only (agent-019's confirmed
 * shape). `workouts.source_template_id` is agent-020's column in
 * migration v5 — v6 does not create or alter it.
 */
export const WORKOUT_TEMPLATES_MIGRATION_V6_SQL = `
CREATE TABLE IF NOT EXISTS workout_templates (
  id TEXT PRIMARY KEY NOT NULL,
  owner_user_id TEXT,
  is_example INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS workout_templates_owner_idx
  ON workout_templates(owner_user_id, deleted_at, updated_at);
CREATE TABLE IF NOT EXISTS workout_template_exercises (
  id TEXT PRIMARY KEY NOT NULL,
  template_id TEXT NOT NULL REFERENCES workout_templates(id),
  exercise_id TEXT NOT NULL REFERENCES exercises(id),
  position INTEGER NOT NULL,
  rest_seconds INTEGER NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS workout_template_exercises_template_idx
  ON workout_template_exercises(template_id, deleted_at, position);
CREATE TABLE IF NOT EXISTS workout_template_sets (
  id TEXT PRIMARY KEY NOT NULL,
  template_exercise_id TEXT NOT NULL REFERENCES workout_template_exercises(id),
  position INTEGER NOT NULL,
  weight_kg REAL,
  reps INTEGER,
  duration_seconds INTEGER,
  distance_meters REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS workout_template_sets_exercise_idx
  ON workout_template_sets(template_exercise_id, deleted_at, position);
`;

/** Minimal expo-sqlite surface; tests adapt node:sqlite to it. */
export interface WorkoutTemplateDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: readonly unknown[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: readonly unknown[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: readonly unknown[]): Promise<T | null>;
  /**
   * expo-sqlite transaction; queues instead of nesting (matches v5). The body
   * gets the connection's direct handle: statements issued on `db` from inside
   * would wait for the queue this transaction is holding (#292).
   */
  withTransactionAsync(task: (tx: WorkoutTemplateDb) => Promise<void>): Promise<void>;
}

interface WorkoutTemplateRow {
  id: string;
  owner_user_id: string | null;
  is_example: number;
  title: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}
interface ExerciseRow {
  id: string;
  template_id: string;
  exercise_id: string;
  position: number;
  rest_seconds: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}
interface SetRow {
  id: string;
  template_exercise_id: string;
  position: number;
  weight_kg: number | null;
  reps: number | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function assertFinite(template: WorkoutTemplate): void {
  for (const exercise of template.exercises) {
    if (!Number.isFinite(exercise.restSeconds)) {
      throw new Error('Rest must be a finite number of seconds.');
    }
    for (const set of exercise.sets) {
      for (const value of [
        set.weightKg,
        set.reps,
        set.durationSeconds,
        set.distanceMeters,
      ]) {
        if (value !== null && !Number.isFinite(value)) {
          throw new Error('Target values must be finite.');
        }
      }
    }
  }
}

export function createSqliteWorkoutTemplateRepository(
  db: WorkoutTemplateDb,
): WorkoutTemplateRepository {
  async function loadAggregate(
    row: WorkoutTemplateRow,
  ): Promise<WorkoutTemplate> {
    const exerciseRows = await db.getAllAsync<ExerciseRow>(
      'SELECT * FROM workout_template_exercises WHERE template_id = ? ORDER BY position',
      [row.id],
    );
    const exercises: WorkoutTemplateExercise[] = [];
    for (const exercise of exerciseRows) {
      const setRows = await db.getAllAsync<SetRow>(
        'SELECT * FROM workout_template_sets WHERE template_exercise_id = ? ORDER BY position',
        [exercise.id],
      );
      exercises.push({
        id: exercise.id,
        templateId: exercise.template_id,
        exerciseId: exercise.exercise_id,
        position: exercise.position,
        restSeconds: exercise.rest_seconds,
        notes: exercise.notes,
        createdAt: exercise.created_at,
        updatedAt: exercise.updated_at,
        deletedAt: exercise.deleted_at,
        sets: setRows.map((set): WorkoutTemplateSet => ({
          id: set.id,
          templateExerciseId: set.template_exercise_id,
          position: set.position,
          weightKg: set.weight_kg,
          reps: set.reps,
          durationSeconds: set.duration_seconds,
          distanceMeters: set.distance_meters,
          createdAt: set.created_at,
          updatedAt: set.updated_at,
          deletedAt: set.deleted_at,
        })),
      });
    }
    return {
      id: row.id,
      ownerUserId: row.owner_user_id,
      isExample: row.is_example !== 0,
      title: row.title,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
      exercises,
    };
  }

  const ownerClause = (ownerUserId: string | null) =>
    ownerUserId === null
      ? { sql: 'owner_user_id IS NULL', params: [] as unknown[] }
      : { sql: 'owner_user_id = ?', params: [ownerUserId] as unknown[] };

  return {
    async list(ownerUserId) {
      const owner = ownerClause(ownerUserId);
      const rows = await db.getAllAsync<WorkoutTemplateRow>(
        `SELECT * FROM workout_templates WHERE deleted_at IS NULL AND (is_example = 1 OR ${owner.sql}) ORDER BY updated_at DESC`,
        owner.params,
      );
      return Promise.all(rows.map(loadAggregate));
    },

    async get(ownerUserId, id) {
      const owner = ownerClause(ownerUserId);
      const row = await db.getFirstAsync<WorkoutTemplateRow>(
        `SELECT * FROM workout_templates WHERE id = ? AND deleted_at IS NULL AND (is_example = 1 OR ${owner.sql})`,
        [id, ...owner.params],
      );
      return row ? loadAggregate(row) : null;
    },

    async save(template) {
      if (template.isExample) {
        throw new Error('Example templates are read-only.');
      }
      assertFinite(template);
      assertUniqueChildIds(template);
      assertTombstoneHierarchy(template);
      // Owner, tombstone and parentage checks run inside the
      // transaction so no concurrent write slips between check
      // and upsert.
      await db.withTransactionAsync(async (tx) => {
        const existing = await tx.getFirstAsync<WorkoutTemplateRow>(
          'SELECT * FROM workout_templates WHERE id = ?',
          [template.id],
        );
        if (existing && existing.is_example !== 0) {
          throw new Error('Example templates are read-only.');
        }
        if (existing && existing.owner_user_id !== template.ownerUserId) {
          throw new Error('A template can only be saved by its owner.');
        }
        if (
          existing &&
          existing.deleted_at !== null &&
          template.deletedAt === null
        ) {
          throw new Error('A deleted template cannot be saved back to life.');
        }
        // Child ids must already belong to this template/exercise; an
        // upsert must never rewrite another template's child in place
        // or resurrect a tombstoned child.
        for (const exercise of template.exercises) {
          const stored = await tx.getFirstAsync<{
            template_id: string;
            deleted_at: string | null;
          }>(
            'SELECT template_id, deleted_at FROM workout_template_exercises WHERE id = ?',
            [exercise.id],
          );
          if (stored && stored.template_id !== template.id) {
            throw new Error('A template exercise belongs to another template.');
          }
          if (
            stored &&
            stored.deleted_at !== null &&
            exercise.deletedAt === null
          ) {
            throw new Error(
              'A deleted template exercise cannot be saved back to life.',
            );
          }
          for (const set of exercise.sets) {
            const storedSet = await tx.getFirstAsync<{
              template_exercise_id: string;
              deleted_at: string | null;
            }>(
              'SELECT template_exercise_id, deleted_at FROM workout_template_sets WHERE id = ?',
              [set.id],
            );
            if (storedSet && storedSet.template_exercise_id !== exercise.id) {
              throw new Error('A template set belongs to another exercise.');
            }
            if (
              storedSet &&
              storedSet.deleted_at !== null &&
              set.deletedAt === null
            ) {
              throw new Error(
                'A deleted template set cannot be saved back to life.',
              );
            }
          }
        }
        await tx.runAsync(
          `INSERT INTO workout_templates (id, owner_user_id, is_example, title, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, 0, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET title = excluded.title, notes = excluded.notes,
             updated_at = excluded.updated_at, deleted_at = excluded.deleted_at`,
          [
            template.id,
            template.ownerUserId,
            template.title,
            template.notes,
            template.createdAt,
            template.updatedAt,
            template.deletedAt,
          ],
        );
        const keptExerciseIds: string[] = [];
        for (const exercise of template.exercises) {
          keptExerciseIds.push(exercise.id);
          await tx.runAsync(
            `INSERT INTO workout_template_exercises (id, template_id, exercise_id, position, rest_seconds, notes, created_at, updated_at, deleted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET exercise_id = excluded.exercise_id, position = excluded.position,
               rest_seconds = excluded.rest_seconds, notes = excluded.notes,
               updated_at = excluded.updated_at, deleted_at = excluded.deleted_at`,
            [
              exercise.id,
              template.id,
              exercise.exerciseId,
              exercise.position,
              exercise.restSeconds,
              exercise.notes,
              exercise.createdAt,
              exercise.updatedAt,
              exercise.deletedAt,
            ],
          );
          const keptSetIds: string[] = [];
          for (const set of exercise.sets) {
            keptSetIds.push(set.id);
            await tx.runAsync(
              `INSERT INTO workout_template_sets (id, template_exercise_id, position, weight_kg, reps, duration_seconds, distance_meters, created_at, updated_at, deleted_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET position = excluded.position, weight_kg = excluded.weight_kg,
                 reps = excluded.reps, duration_seconds = excluded.duration_seconds,
                 distance_meters = excluded.distance_meters, updated_at = excluded.updated_at,
                 deleted_at = excluded.deleted_at`,
              [
                set.id,
                exercise.id,
                set.position,
                set.weightKg,
                set.reps,
                set.durationSeconds,
                set.distanceMeters,
                set.createdAt,
                set.updatedAt,
                set.deletedAt,
              ],
            );
          }
          // Child diff: sets dropped from the aggregate tombstone.
          const placeholders = keptSetIds.map(() => '?').join(', ') || "''";
          await tx.runAsync(
            `UPDATE workout_template_sets SET deleted_at = ?, updated_at = ?
             WHERE template_exercise_id = ? AND deleted_at IS NULL AND id NOT IN (${placeholders})`,
            [
              template.updatedAt,
              template.updatedAt,
              exercise.id,
              ...keptSetIds,
            ],
          );
        }
        const placeholders = keptExerciseIds.map(() => '?').join(', ') || "''";
        await tx.runAsync(
          `UPDATE workout_template_sets SET deleted_at = ?, updated_at = ?
           WHERE deleted_at IS NULL AND template_exercise_id IN (
             SELECT id FROM workout_template_exercises
             WHERE template_id = ? AND deleted_at IS NULL AND id NOT IN (${placeholders}))`,
          [
            template.updatedAt,
            template.updatedAt,
            template.id,
            ...keptExerciseIds,
          ],
        );
        await tx.runAsync(
          `UPDATE workout_template_exercises SET deleted_at = ?, updated_at = ?
           WHERE template_id = ? AND deleted_at IS NULL AND id NOT IN (${placeholders})`,
          [
            template.updatedAt,
            template.updatedAt,
            template.id,
            ...keptExerciseIds,
          ],
        );
      });
      return template;
    },

    async remove(ownerUserId, id, deletedAt) {
      const owner = ownerClause(ownerUserId);
      const row = await db.getFirstAsync<WorkoutTemplateRow>(
        `SELECT * FROM workout_templates WHERE id = ? AND is_example = 0 AND ${owner.sql}`,
        [id, ...owner.params],
      );
      // Idempotent: never re-stamp an existing tombstone.
      if (!row || row.deleted_at !== null) return;
      await db.withTransactionAsync(async (tx) => {
        await tx.runAsync(
          `UPDATE workout_template_sets SET deleted_at = COALESCE(deleted_at, ?),
               updated_at = CASE WHEN deleted_at IS NULL THEN ? ELSE updated_at END
           WHERE template_exercise_id IN (SELECT id FROM workout_template_exercises WHERE template_id = ?)`,
          [deletedAt, deletedAt, id],
        );
        await tx.runAsync(
          `UPDATE workout_template_exercises SET deleted_at = COALESCE(deleted_at, ?),
               updated_at = CASE WHEN deleted_at IS NULL THEN ? ELSE updated_at END
           WHERE template_id = ?`,
          [deletedAt, deletedAt, id],
        );
        await tx.runAsync(
          'UPDATE workout_templates SET deleted_at = ?, updated_at = ? WHERE id = ?',
          [deletedAt, deletedAt, id],
        );
      });
    },

    async ensureExamplesSeeded(now) {
      let inserted = 0;
      await db.withTransactionAsync(async (tx) => {
        for (const template of EXAMPLE_TEMPLATES) {
          const existing = await tx.getFirstAsync<{ id: string }>(
            'SELECT id FROM workout_templates WHERE id = ?',
            [template.id],
          );
          // A row with this id already exists: it is ours and already seeded,
          // or it was tombstoned by the user. Either way nothing is written.
          if (existing) continue;
          await tx.runAsync(
            `INSERT INTO workout_templates (id, owner_user_id, is_example, title, notes, created_at, updated_at, deleted_at)
             VALUES (?, NULL, 1, ?, ?, ?, ?, NULL)`,
            [template.id, template.title, template.notes, now, now],
          );
          for (const exercise of template.exercises) {
            await tx.runAsync(
              `INSERT INTO workout_template_exercises (id, template_id, exercise_id, position, rest_seconds, notes, created_at, updated_at, deleted_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
              [
                exercise.id,
                template.id,
                exercise.exerciseId,
                exercise.position,
                exercise.restSeconds,
                exercise.notes,
                now,
                now,
              ],
            );
            for (const set of exercise.sets) {
              await tx.runAsync(
                `INSERT INTO workout_template_sets (id, template_exercise_id, position, weight_kg, reps, duration_seconds, distance_meters, created_at, updated_at, deleted_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
                [
                  set.id,
                  exercise.id,
                  set.position,
                  set.weightKg,
                  set.reps,
                  set.durationSeconds,
                  set.distanceMeters,
                  now,
                  now,
                ],
              );
            }
          }
          inserted += 1;
        }
      });
      return inserted;
    },

    async count(ownerUserId) {
      const owner = ownerClause(ownerUserId);
      const row = await db.getFirstAsync<{ n: number }>(
        `SELECT COUNT(*) AS n FROM workout_templates WHERE deleted_at IS NULL AND is_example = 0 AND ${owner.sql}`,
        owner.params,
      );
      return row?.n ?? 0;
    },
  };
}
