import type { Routine, RoutineExercise, RoutineSet } from '../types';
import {
  assertTombstoneHierarchy,
  assertUniqueChildIds,
  type RoutineRepository,
} from './repository';

/**
 * Staged migration v6 (allocated to agent-021 on issue #18, final)
 * and the real SQLite routine repository, mirroring agent-019's v4
 * and agent-020's v5 staging: no file PR #19 touches is edited here.
 * When PR #19 lands on `dev`, `ROUTINES_MIGRATION_V6_SQL` appends to
 * `LOCAL_MIGRATIONS` unchanged as version 6, after v4 (exercises)
 * and v5 (workouts); containers then swap to this repository.
 *
 * Routines reference `exercises.id` only (agent-019's confirmed
 * shape). `workouts.source_routine_id` is agent-020's column in
 * migration v5 — v6 does not create or alter it.
 */
export const ROUTINES_MIGRATION_V6_SQL = `
CREATE TABLE IF NOT EXISTS routines (
  id TEXT PRIMARY KEY NOT NULL,
  owner_user_id TEXT,
  title TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS routines_owner_idx
  ON routines(owner_user_id, deleted_at, updated_at);
CREATE TABLE IF NOT EXISTS routine_exercises (
  id TEXT PRIMARY KEY NOT NULL,
  routine_id TEXT NOT NULL REFERENCES routines(id),
  exercise_id TEXT NOT NULL REFERENCES exercises(id),
  position INTEGER NOT NULL,
  rest_seconds INTEGER NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS routine_exercises_routine_idx
  ON routine_exercises(routine_id, deleted_at, position);
CREATE TABLE IF NOT EXISTS routine_sets (
  id TEXT PRIMARY KEY NOT NULL,
  routine_exercise_id TEXT NOT NULL REFERENCES routine_exercises(id),
  position INTEGER NOT NULL,
  weight_kg REAL,
  reps INTEGER,
  duration_seconds INTEGER,
  distance_meters REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS routine_sets_exercise_idx
  ON routine_sets(routine_exercise_id, deleted_at, position);
`;

/** Minimal expo-sqlite surface; tests adapt node:sqlite to it. */
export interface RoutineDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: readonly unknown[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: readonly unknown[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: readonly unknown[]): Promise<T | null>;
  /** expo-sqlite transaction; queues instead of nesting (matches v5). */
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

interface RoutineRow {
  id: string;
  owner_user_id: string | null;
  title: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}
interface ExerciseRow {
  id: string;
  routine_id: string;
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
  routine_exercise_id: string;
  position: number;
  weight_kg: number | null;
  reps: number | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function assertFinite(routine: Routine): void {
  for (const exercise of routine.exercises) {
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

export function createSqliteRoutineRepository(
  db: RoutineDb,
): RoutineRepository {
  async function loadAggregate(row: RoutineRow): Promise<Routine> {
    const exerciseRows = await db.getAllAsync<ExerciseRow>(
      'SELECT * FROM routine_exercises WHERE routine_id = ? ORDER BY position',
      [row.id],
    );
    const exercises: RoutineExercise[] = [];
    for (const exercise of exerciseRows) {
      const setRows = await db.getAllAsync<SetRow>(
        'SELECT * FROM routine_sets WHERE routine_exercise_id = ? ORDER BY position',
        [exercise.id],
      );
      exercises.push({
        id: exercise.id,
        routineId: exercise.routine_id,
        exerciseId: exercise.exercise_id,
        position: exercise.position,
        restSeconds: exercise.rest_seconds,
        notes: exercise.notes,
        createdAt: exercise.created_at,
        updatedAt: exercise.updated_at,
        deletedAt: exercise.deleted_at,
        sets: setRows.map((set): RoutineSet => ({
          id: set.id,
          routineExerciseId: set.routine_exercise_id,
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
      const rows = await db.getAllAsync<RoutineRow>(
        `SELECT * FROM routines WHERE deleted_at IS NULL AND ${owner.sql} ORDER BY updated_at DESC`,
        owner.params,
      );
      return Promise.all(rows.map(loadAggregate));
    },

    async get(ownerUserId, id) {
      const owner = ownerClause(ownerUserId);
      const row = await db.getFirstAsync<RoutineRow>(
        `SELECT * FROM routines WHERE id = ? AND deleted_at IS NULL AND ${owner.sql}`,
        [id, ...owner.params],
      );
      return row ? loadAggregate(row) : null;
    },

    async save(routine) {
      assertFinite(routine);
      assertUniqueChildIds(routine);
      assertTombstoneHierarchy(routine);
      // Owner, tombstone and parentage checks run inside the
      // transaction so no concurrent write slips between check
      // and upsert.
      await db.withTransactionAsync(async () => {
        const existing = await db.getFirstAsync<RoutineRow>(
          'SELECT * FROM routines WHERE id = ?',
          [routine.id],
        );
        if (existing && existing.owner_user_id !== routine.ownerUserId) {
          throw new Error('A routine can only be saved by its owner.');
        }
        if (
          existing &&
          existing.deleted_at !== null &&
          routine.deletedAt === null
        ) {
          throw new Error('A deleted routine cannot be saved back to life.');
        }
        // Child ids must already belong to this routine/exercise; an
        // upsert must never rewrite another routine's child in place
        // or resurrect a tombstoned child.
        for (const exercise of routine.exercises) {
          const stored = await db.getFirstAsync<{
            routine_id: string;
            deleted_at: string | null;
          }>(
            'SELECT routine_id, deleted_at FROM routine_exercises WHERE id = ?',
            [exercise.id],
          );
          if (stored && stored.routine_id !== routine.id) {
            throw new Error('A routine exercise belongs to another routine.');
          }
          if (
            stored &&
            stored.deleted_at !== null &&
            exercise.deletedAt === null
          ) {
            throw new Error(
              'A deleted routine exercise cannot be saved back to life.',
            );
          }
          for (const set of exercise.sets) {
            const storedSet = await db.getFirstAsync<{
              routine_exercise_id: string;
              deleted_at: string | null;
            }>(
              'SELECT routine_exercise_id, deleted_at FROM routine_sets WHERE id = ?',
              [set.id],
            );
            if (storedSet && storedSet.routine_exercise_id !== exercise.id) {
              throw new Error('A routine set belongs to another exercise.');
            }
            if (
              storedSet &&
              storedSet.deleted_at !== null &&
              set.deletedAt === null
            ) {
              throw new Error(
                'A deleted routine set cannot be saved back to life.',
              );
            }
          }
        }
        await db.runAsync(
          `INSERT INTO routines (id, owner_user_id, title, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET title = excluded.title, notes = excluded.notes,
             updated_at = excluded.updated_at, deleted_at = excluded.deleted_at`,
          [
            routine.id,
            routine.ownerUserId,
            routine.title,
            routine.notes,
            routine.createdAt,
            routine.updatedAt,
            routine.deletedAt,
          ],
        );
        const keptExerciseIds: string[] = [];
        for (const exercise of routine.exercises) {
          keptExerciseIds.push(exercise.id);
          await db.runAsync(
            `INSERT INTO routine_exercises (id, routine_id, exercise_id, position, rest_seconds, notes, created_at, updated_at, deleted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET exercise_id = excluded.exercise_id, position = excluded.position,
               rest_seconds = excluded.rest_seconds, notes = excluded.notes,
               updated_at = excluded.updated_at, deleted_at = excluded.deleted_at`,
            [
              exercise.id,
              routine.id,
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
            await db.runAsync(
              `INSERT INTO routine_sets (id, routine_exercise_id, position, weight_kg, reps, duration_seconds, distance_meters, created_at, updated_at, deleted_at)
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
          await db.runAsync(
            `UPDATE routine_sets SET deleted_at = ?, updated_at = ?
             WHERE routine_exercise_id = ? AND deleted_at IS NULL AND id NOT IN (${placeholders})`,
            [routine.updatedAt, routine.updatedAt, exercise.id, ...keptSetIds],
          );
        }
        const placeholders = keptExerciseIds.map(() => '?').join(', ') || "''";
        await db.runAsync(
          `UPDATE routine_sets SET deleted_at = ?, updated_at = ?
           WHERE deleted_at IS NULL AND routine_exercise_id IN (
             SELECT id FROM routine_exercises
             WHERE routine_id = ? AND deleted_at IS NULL AND id NOT IN (${placeholders}))`,
          [
            routine.updatedAt,
            routine.updatedAt,
            routine.id,
            ...keptExerciseIds,
          ],
        );
        await db.runAsync(
          `UPDATE routine_exercises SET deleted_at = ?, updated_at = ?
           WHERE routine_id = ? AND deleted_at IS NULL AND id NOT IN (${placeholders})`,
          [
            routine.updatedAt,
            routine.updatedAt,
            routine.id,
            ...keptExerciseIds,
          ],
        );
      });
      return routine;
    },

    async remove(ownerUserId, id, deletedAt) {
      const owner = ownerClause(ownerUserId);
      const row = await db.getFirstAsync<RoutineRow>(
        `SELECT * FROM routines WHERE id = ? AND ${owner.sql}`,
        [id, ...owner.params],
      );
      if (!row) return;
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          `UPDATE routine_sets SET deleted_at = COALESCE(deleted_at, ?), updated_at = ?
           WHERE routine_exercise_id IN (SELECT id FROM routine_exercises WHERE routine_id = ?)`,
          [deletedAt, deletedAt, id],
        );
        await db.runAsync(
          `UPDATE routine_exercises SET deleted_at = COALESCE(deleted_at, ?), updated_at = ?
           WHERE routine_id = ?`,
          [deletedAt, deletedAt, id],
        );
        await db.runAsync(
          'UPDATE routines SET deleted_at = ?, updated_at = ? WHERE id = ?',
          [deletedAt, deletedAt, id],
        );
      });
    },

    async count(ownerUserId) {
      const owner = ownerClause(ownerUserId);
      const row = await db.getFirstAsync<{ n: number }>(
        `SELECT COUNT(*) AS n FROM routines WHERE deleted_at IS NULL AND ${owner.sql}`,
        owner.params,
      );
      return row?.n ?? 0;
    },
  };
}
