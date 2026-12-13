import type {
  Exercise,
  SetMeasurements,
  WeightUnit,
  Workout,
  WorkoutDetail,
  WorkoutExercise,
  WorkoutSet,
} from '../types';
import {
  assertMoveIndex,
  nextCompletionTime,
  normalizeWorkoutText,
  resolveRestSeconds,
  WorkoutRepositoryError,
  type ExercisePickerSource,
  type WorkoutRepository,
} from './repository';
import { canCompleteSet, validateSetMeasurements } from './set-inputs';
import { restEndsAt } from './timing';
import { moveToPosition, previousHints } from './workout-logic';

/**
 * SQLite workout store for Slice 5 (issue #13).
 *
 * Mobile migration version v5 was allocated to agent-020 by avuny on
 * sync issue #18 (comment 7648615402: 019 v4, 020 v5, 021 v6);
 * versions are never self-picked. The v5 SQL lives here, inside the
 * workouts slice, until PR #19 lands: PR #19 touches the shared
 * mobile DB wiring (`src/db/migrations.ts`, `src/db/schema.ts`), and
 * nobody edits files PR #19 touches until it is on dev. When it
 * lands, this SQL is appended to LOCAL_MIGRATIONS as version 5
 * unchanged (after agent-019's v4, which creates the `exercises`
 * table these foreign keys reference) and the screen containers swap
 * the interim in-memory repository for this one.
 *
 * The local DB is the source of truth: every change writes here
 * immediately in a transaction, elapsed and rest time derive from
 * persisted timestamps, and an active workout survives app kill and
 * relaunch because it is read back from these tables alone.
 * Deletes are tombstones (`deleted_at`), never hard deletes, so
 * Slice 8 sync can attach. `local_settings` is local-only (never
 * synced) and carries the kg/lb display setting; storage is kg.
 */
export const WORKOUTS_MIGRATION_VERSION = 5;

export const WORKOUTS_MIGRATION_V5_SQL = `
CREATE TABLE IF NOT EXISTS workouts (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  owner_user_id TEXT,
  source_template_id TEXT,
  title TEXT,
  notes TEXT,
  status TEXT NOT NULL CHECK (status IN ('active', 'finished')),
  started_at TEXT NOT NULL,
  finished_at TEXT,
  rest_ends_at TEXT,
  rest_duration_seconds INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS workouts_one_active_per_owner_idx
  ON workouts(COALESCE(owner_user_id, ''))
  WHERE status = 'active' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS workouts_owner_status_started_idx
  ON workouts(owner_user_id, status, started_at);
CREATE TABLE IF NOT EXISTS workout_exercises (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  workout_id TEXT NOT NULL REFERENCES workouts(id),
  exercise_id TEXT NOT NULL REFERENCES exercises(id),
  position INTEGER NOT NULL,
  rest_seconds INTEGER NOT NULL DEFAULT 120 CHECK (rest_seconds > 0),
  notes TEXT
);
CREATE INDEX IF NOT EXISTS workout_exercises_workout_position_idx
  ON workout_exercises(workout_id, position);
CREATE INDEX IF NOT EXISTS workout_exercises_exercise_idx
  ON workout_exercises(exercise_id);
CREATE TABLE IF NOT EXISTS workout_sets (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises(id),
  position INTEGER NOT NULL,
  weight_kg REAL,
  reps INTEGER,
  duration_seconds INTEGER,
  distance_meters REAL,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS workout_sets_entry_position_idx
  ON workout_sets(workout_exercise_id, position);
CREATE TABLE IF NOT EXISTS local_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
`;

/** The expo-sqlite subset this store needs; tests adapt node:sqlite. */
export interface WorkoutsSqliteDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: readonly unknown[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params?: readonly unknown[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: readonly unknown[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export interface SqliteWorkoutRepository
  extends WorkoutRepository, ExercisePickerSource {
  /** Creates the v5 tables if absent; safe on every launch. */
  ensureSchema(): Promise<void>;
}

interface WorkoutRow {
  id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  owner_user_id: string | null;
  source_template_id: string | null;
  title: string | null;
  notes: string | null;
  status: Workout['status'];
  started_at: string;
  finished_at: string | null;
  rest_ends_at: string | null;
  rest_duration_seconds: number | null;
}

interface WorkoutExerciseRow {
  id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  workout_id: string;
  exercise_id: string;
  position: number;
  rest_seconds: number;
  notes: string | null;
}

interface WorkoutSetRow {
  id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  workout_exercise_id: string;
  position: number;
  weight_kg: number | null;
  reps: number | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  completed_at: string | null;
}

/** Columns of agent-019's v4 `exercises` table this store joins. */
interface ExerciseRow {
  id: string;
  name: string;
  equipment: Exercise['equipment'];
  primary_muscle: Exercise['primaryMuscle'];
  secondary_muscles: string;
  exercise_type: Exercise['exerciseType'];
  asset_url: string | null;
  is_custom: number;
  owner_user_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function rowToWorkout(row: WorkoutRow): Workout {
  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    ownerUserId: row.owner_user_id,
    sourceTemplateId: row.source_template_id,
    title: row.title,
    notes: row.notes,
    status: row.status,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    restEndsAt: row.rest_ends_at,
    restDurationSeconds: row.rest_duration_seconds,
  };
}

function rowToWorkoutExercise(row: WorkoutExerciseRow): WorkoutExercise {
  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    workoutId: row.workout_id,
    exerciseId: row.exercise_id,
    position: row.position,
    restSeconds: row.rest_seconds,
    notes: row.notes,
  };
}

function rowToWorkoutSet(row: WorkoutSetRow): WorkoutSet {
  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    workoutExerciseId: row.workout_exercise_id,
    position: row.position,
    weightKg: row.weight_kg,
    reps: row.reps,
    durationSeconds: row.duration_seconds,
    distanceMeters: row.distance_meters,
    completedAt: row.completed_at,
  };
}

function rowToExercise(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    name: row.name,
    equipment: row.equipment,
    primaryMuscle: row.primary_muscle,
    secondaryMuscles: JSON.parse(
      row.secondary_muscles,
    ) as Exercise['secondaryMuscles'],
    exerciseType: row.exercise_type,
    assetUrl: row.asset_url,
    isCustom: row.is_custom === 1,
    ownerUserId: row.owner_user_id,
  };
}

export function createSqliteWorkoutRepository(
  db: WorkoutsSqliteDb,
  options: { newId?: () => string; now?: () => Date } = {},
): SqliteWorkoutRepository {
  let counter = 0;
  const newId =
    options.newId ??
    (() => {
      const cryptoId = globalThis.crypto?.randomUUID?.();
      if (cryptoId) return cryptoId;
      counter += 1;
      return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
    });
  const now = options.now ?? (() => new Date());
  const isoNow = () => now().toISOString();

  async function exerciseById(exerciseId: string): Promise<Exercise> {
    const row = await db.getFirstAsync<ExerciseRow>(
      'SELECT * FROM exercises WHERE id = ?;',
      [exerciseId],
    );
    if (!row)
      throw new WorkoutRepositoryError(
        'exercise-not-found',
        'That exercise is no longer available on this device.',
      );
    return rowToExercise(row);
  }

  async function workoutById(workoutId: string): Promise<Workout> {
    const row = await db.getFirstAsync<WorkoutRow>(
      'SELECT * FROM workouts WHERE id = ? AND deleted_at IS NULL;',
      [workoutId],
    );
    if (!row)
      throw new WorkoutRepositoryError(
        'workout-not-found',
        'That workout is no longer available on this device.',
      );
    return rowToWorkout(row);
  }

  async function detail(workout: Workout): Promise<WorkoutDetail> {
    const entryRows = await db.getAllAsync<WorkoutExerciseRow>(
      `SELECT * FROM workout_exercises
       WHERE workout_id = ? AND deleted_at IS NULL
       ORDER BY position ASC;`,
      [workout.id],
    );
    const exercises = [];
    for (const entryRow of entryRows) {
      const setRows = await db.getAllAsync<WorkoutSetRow>(
        `SELECT * FROM workout_sets
         WHERE workout_exercise_id = ? AND deleted_at IS NULL
         ORDER BY position ASC;`,
        [entryRow.id],
      );
      exercises.push({
        workoutExercise: rowToWorkoutExercise(entryRow),
        // Tombstoned exercise rows still join, so History keeps its
        // names; the foreign key makes a missing row unreachable.
        exercise: await exerciseById(entryRow.exercise_id),
        sets: setRows.map(rowToWorkoutSet),
      });
    }
    return { workout, exercises };
  }

  async function touch(workoutId: string, at: string): Promise<void> {
    await db.runAsync('UPDATE workouts SET updated_at = ? WHERE id = ?;', [
      at,
      workoutId,
    ]);
  }

  async function workoutExerciseById(
    workoutId: string,
    workoutExerciseId: string,
  ): Promise<WorkoutExercise> {
    const row = await db.getFirstAsync<WorkoutExerciseRow>(
      `SELECT * FROM workout_exercises
       WHERE id = ? AND workout_id = ? AND deleted_at IS NULL;`,
      [workoutExerciseId, workoutId],
    );
    if (!row)
      throw new WorkoutRepositoryError(
        'exercise-not-found',
        'That exercise is no longer in this workout.',
      );
    return rowToWorkoutExercise(row);
  }

  async function setById(
    workoutId: string,
    setId: string,
  ): Promise<WorkoutSet> {
    const row = await db.getFirstAsync<WorkoutSetRow>(
      'SELECT * FROM workout_sets WHERE id = ? AND deleted_at IS NULL;',
      [setId],
    );
    if (!row)
      throw new WorkoutRepositoryError(
        'set-not-found',
        'That set is no longer in this workout.',
      );
    await workoutExerciseById(workoutId, row.workout_exercise_id);
    return rowToWorkoutSet(row);
  }

  /**
   * The running rest belongs to the most recently completed live set
   * (derived from persisted completed_at, no extra column): clearing
   * that set — uncomplete, remove set, or remove its exercise — ends
   * the rest; clearing an earlier set keeps it.
   */
  async function ownsRunningRest(
    workoutId: string,
    completedAts: readonly (string | null)[],
  ): Promise<boolean> {
    const latest = await db.getFirstAsync<{ completed_at: string | null }>(
      `SELECT MAX(s.completed_at) AS completed_at
       FROM workout_sets s
       JOIN workout_exercises e ON e.id = s.workout_exercise_id
       WHERE e.workout_id = ? AND e.deleted_at IS NULL
         AND s.deleted_at IS NULL;`,
      [workoutId],
    );
    return (
      latest?.completed_at != null && completedAts.includes(latest.completed_at)
    );
  }

  async function clearRest(workoutId: string, at: string): Promise<void> {
    await db.runAsync(
      `UPDATE workouts
       SET rest_ends_at = NULL, rest_duration_seconds = NULL,
           updated_at = ?
       WHERE id = ?;`,
      [at, workoutId],
    );
  }

  async function tombstoneWorkout(workoutId: string): Promise<void> {
    const at = isoNow();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE workouts
         SET deleted_at = ?, rest_ends_at = NULL,
             rest_duration_seconds = NULL, updated_at = ?
         WHERE id = ?;`,
        [at, at, workoutId],
      );
      await db.runAsync(
        `UPDATE workout_sets
         SET deleted_at = COALESCE(deleted_at, ?),
             updated_at = CASE WHEN deleted_at IS NULL THEN ? ELSE updated_at END
         WHERE workout_exercise_id IN
           (SELECT id FROM workout_exercises WHERE workout_id = ?);`,
        [at, at, workoutId],
      );
      await db.runAsync(
        `UPDATE workout_exercises
         SET deleted_at = COALESCE(deleted_at, ?),
             updated_at = CASE WHEN deleted_at IS NULL THEN ? ELSE updated_at END
         WHERE workout_id = ?;`,
        [at, at, workoutId],
      );
    });
  }

  function assertActive(workout: Workout): void {
    if (workout.status !== 'active')
      throw new WorkoutRepositoryError(
        'workout-not-active',
        'Only an active workout can be changed this way. Finished workouts can be edited from History.',
      );
  }

  /** Catalog rows are visible to everyone; custom rows only to their owner. */
  function exerciseVisibleTo(
    exercise: Exercise,
    ownerUserId: string | null,
  ): boolean {
    return !exercise.isCustom || exercise.ownerUserId === ownerUserId;
  }

  function assertMeasurementsValid(
    exercise: Exercise,
    measurements: SetMeasurements,
    completed: boolean,
  ): void {
    const errors = validateSetMeasurements(
      exercise.exerciseType,
      measurements,
      { completed },
    );
    if (errors.length > 0)
      throw new WorkoutRepositoryError(
        'set-invalid',
        'Those set values do not fit this exercise.',
      );
  }

  function normalizeMeasurements(
    partial: Partial<SetMeasurements>,
  ): SetMeasurements {
    return {
      weightKg: partial.weightKg ?? null,
      reps: partial.reps ?? null,
      durationSeconds: partial.durationSeconds ?? null,
      distanceMeters: partial.distanceMeters ?? null,
    };
  }

  async function insertEntry(
    workoutId: string,
    exerciseId: string,
    position: number,
    restSeconds: number,
    notes: string | null,
    at: string,
  ): Promise<string> {
    const id = newId();
    await db.runAsync(
      `INSERT INTO workout_exercises
         (id, created_at, updated_at, deleted_at, workout_id,
          exercise_id, position, rest_seconds, notes)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?);`,
      [id, at, at, workoutId, exerciseId, position, restSeconds, notes],
    );
    return id;
  }

  async function insertSet(
    workoutExerciseId: string,
    position: number,
    measurements: SetMeasurements,
    at: string,
  ): Promise<void> {
    await db.runAsync(
      `INSERT INTO workout_sets
         (id, created_at, updated_at, deleted_at, workout_exercise_id,
          position, weight_kg, reps, duration_seconds, distance_meters,
          completed_at)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, NULL);`,
      [
        newId(),
        at,
        at,
        workoutExerciseId,
        position,
        measurements.weightKg,
        measurements.reps,
        measurements.durationSeconds,
        measurements.distanceMeters,
      ],
    );
  }

  /** Rewrites sibling positions to 0..n-1 after a removal. */
  async function renumberEntries(workoutId: string, at: string): Promise<void> {
    const rows = await db.getAllAsync<WorkoutExerciseRow>(
      `SELECT * FROM workout_exercises
       WHERE workout_id = ? AND deleted_at IS NULL
       ORDER BY position ASC;`,
      [workoutId],
    );
    for (const [position, row] of rows.entries())
      if (row.position !== position)
        await db.runAsync(
          'UPDATE workout_exercises SET position = ?, updated_at = ? WHERE id = ?;',
          [position, at, row.id],
        );
  }

  async function renumberSets(
    workoutExerciseId: string,
    at: string,
  ): Promise<void> {
    const rows = await db.getAllAsync<WorkoutSetRow>(
      `SELECT * FROM workout_sets
       WHERE workout_exercise_id = ? AND deleted_at IS NULL
       ORDER BY position ASC;`,
      [workoutExerciseId],
    );
    for (const [position, row] of rows.entries())
      if (row.position !== position)
        await db.runAsync(
          'UPDATE workout_sets SET position = ?, updated_at = ? WHERE id = ?;',
          [position, at, row.id],
        );
  }

  return {
    async ensureSchema() {
      await db.execAsync(WORKOUTS_MIGRATION_V5_SQL);
    },

    async listPickerExercises(ownerUserId) {
      const rows = await db.getAllAsync<ExerciseRow>(
        `SELECT * FROM exercises
         WHERE deleted_at IS NULL
           AND (is_custom = 0 OR owner_user_id IS ?)
         ORDER BY name COLLATE NOCASE ASC;`,
        [ownerUserId],
      );
      return rows.map(rowToExercise);
    },

    async getActiveWorkout(ownerUserId) {
      const row = await db.getFirstAsync<WorkoutRow>(
        `SELECT * FROM workouts
         WHERE status = 'active' AND deleted_at IS NULL
           AND owner_user_id IS ?;`,
        [ownerUserId],
      );
      return row ? detail(rowToWorkout(row)) : null;
    },

    async startWorkout(ownerUserId, startOptions = {}) {
      // Validate every copied exercise before writing anything, so a
      // template-started workout is created atomically or not at all.
      for (const entry of startOptions.exercises ?? []) {
        const exercise = await exerciseById(entry.exerciseId);
        if (
          exercise.deletedAt !== null ||
          !exerciseVisibleTo(exercise, ownerUserId)
        )
          throw new WorkoutRepositoryError(
            'exercise-not-found',
            'That exercise is no longer available on this device.',
          );
        resolveRestSeconds(entry.restSeconds);
        for (const planned of entry.sets ?? [])
          assertMeasurementsValid(
            exercise,
            normalizeMeasurements(planned),
            false,
          );
      }
      const at = isoNow();
      const workoutId = newId();
      try {
        await db.withTransactionAsync(async () => {
          const existing = await db.getFirstAsync<{ id: string }>(
            `SELECT id FROM workouts
             WHERE status = 'active' AND deleted_at IS NULL
               AND owner_user_id IS ?;`,
            [ownerUserId],
          );
          if (existing)
            throw new WorkoutRepositoryError(
              'active-workout-exists',
              'A workout is already in progress.',
            );
          await db.runAsync(
            `INSERT INTO workouts
               (id, created_at, updated_at, deleted_at, owner_user_id,
                source_template_id, title, notes, status, started_at,
                finished_at, rest_ends_at, rest_duration_seconds)
             VALUES (?, ?, ?, NULL, ?, ?, ?, ?, 'active', ?, NULL, NULL, NULL);`,
            [
              workoutId,
              at,
              at,
              ownerUserId,
              startOptions.sourceTemplateId ?? null,
              normalizeWorkoutText(startOptions.title),
              normalizeWorkoutText(startOptions.notes),
              at,
            ],
          );
          for (const [position, entry] of (
            startOptions.exercises ?? []
          ).entries()) {
            const entryId = await insertEntry(
              workoutId,
              entry.exerciseId,
              position,
              resolveRestSeconds(entry.restSeconds),
              normalizeWorkoutText(entry.notes),
              at,
            );
            for (const [setPosition, planned] of (entry.sets ?? []).entries())
              await insertSet(
                entryId,
                setPosition,
                normalizeMeasurements(planned),
                at,
              );
          }
        });
      } catch (error) {
        // The partial unique index is the backstop for the check above
        // if two starts race; surface it as the same domain error.
        if (
          error instanceof Error &&
          /workouts_one_active_per_owner_idx/.test(error.message)
        )
          throw new WorkoutRepositoryError(
            'active-workout-exists',
            'A workout is already in progress.',
          );
        throw error;
      }
      return detail(await workoutById(workoutId));
    },

    async getWorkout(workoutId) {
      const row = await db.getFirstAsync<WorkoutRow>(
        'SELECT * FROM workouts WHERE id = ? AND deleted_at IS NULL;',
        [workoutId],
      );
      return row ? detail(rowToWorkout(row)) : null;
    },

    async listHistory(ownerUserId) {
      const rows = await db.getAllAsync<WorkoutRow>(
        `SELECT * FROM workouts
         WHERE status = 'finished' AND deleted_at IS NULL
           AND owner_user_id IS ?
         ORDER BY started_at DESC;`,
        [ownerUserId],
      );
      const details = [];
      for (const row of rows) details.push(await detail(rowToWorkout(row)));
      return details;
    },

    async addExercise(workoutId, exerciseId, addOptions = {}) {
      const workout = await workoutById(workoutId);
      assertActive(workout);
      const exercise = await exerciseById(exerciseId);
      if (
        exercise.deletedAt !== null ||
        !exerciseVisibleTo(exercise, workout.ownerUserId)
      )
        throw new WorkoutRepositoryError(
          'exercise-not-found',
          'That exercise is no longer available on this device.',
        );
      const at = isoNow();
      await db.withTransactionAsync(async () => {
        const siblings = await db.getAllAsync<{ id: string }>(
          `SELECT id FROM workout_exercises
           WHERE workout_id = ? AND deleted_at IS NULL;`,
          [workoutId],
        );
        await insertEntry(
          workoutId,
          exerciseId,
          siblings.length,
          resolveRestSeconds(addOptions.restSeconds),
          normalizeWorkoutText(addOptions.notes),
          at,
        );
        await touch(workoutId, at);
      });
      return detail(await workoutById(workoutId));
    },

    async removeExercise(workoutId, workoutExerciseId) {
      const workout = await workoutById(workoutId);
      assertActive(workout);
      await workoutExerciseById(workoutId, workoutExerciseId);
      const entrySets = await db.getAllAsync<{
        completed_at: string | null;
      }>(
        `SELECT completed_at FROM workout_sets
         WHERE workout_exercise_id = ? AND deleted_at IS NULL;`,
        [workoutExerciseId],
      );
      const ownedRest = await ownsRunningRest(
        workoutId,
        entrySets.map((row) => row.completed_at),
      );
      const at = isoNow();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          `UPDATE workout_sets
           SET deleted_at = COALESCE(deleted_at, ?),
             updated_at = CASE WHEN deleted_at IS NULL THEN ? ELSE updated_at END
           WHERE workout_exercise_id = ?;`,
          [at, at, workoutExerciseId],
        );
        await db.runAsync(
          `UPDATE workout_exercises
           SET deleted_at = ?, updated_at = ? WHERE id = ?;`,
          [at, at, workoutExerciseId],
        );
        await renumberEntries(workoutId, at);
        if (ownedRest) await clearRest(workoutId, at);
        else await touch(workoutId, at);
      });
      return detail(await workoutById(workoutId));
    },

    async moveExercise(workoutId, workoutExerciseId, toIndex) {
      const workout = await workoutById(workoutId);
      assertActive(workout);
      assertMoveIndex(toIndex);
      await workoutExerciseById(workoutId, workoutExerciseId);
      const at = isoNow();
      const rows = await db.getAllAsync<WorkoutExerciseRow>(
        `SELECT * FROM workout_exercises
         WHERE workout_id = ? AND deleted_at IS NULL
         ORDER BY position ASC;`,
        [workoutId],
      );
      const current = rows.map(rowToWorkoutExercise);
      const moved = moveToPosition(current, workoutExerciseId, toIndex);
      // Moving to the position already occupied changes nothing.
      const changed = moved.filter(
        (row) =>
          current.find((candidate) => candidate.id === row.id)?.position !==
          row.position,
      );
      if (changed.length === 0) return detail(await workoutById(workoutId));
      await db.withTransactionAsync(async () => {
        for (const row of changed)
          await db.runAsync(
            'UPDATE workout_exercises SET position = ?, updated_at = ? WHERE id = ?;',
            [row.position, at, row.id],
          );
        await touch(workoutId, at);
      });
      return detail(await workoutById(workoutId));
    },

    async addSet(workoutId, workoutExerciseId, measurements = {}) {
      const workout = await workoutById(workoutId);
      assertActive(workout);
      const parent = await workoutExerciseById(workoutId, workoutExerciseId);
      const normalized = normalizeMeasurements(measurements);
      assertMeasurementsValid(
        await exerciseById(parent.exerciseId),
        normalized,
        false,
      );
      const at = isoNow();
      await db.withTransactionAsync(async () => {
        const siblings = await db.getAllAsync<{ id: string }>(
          `SELECT id FROM workout_sets
           WHERE workout_exercise_id = ? AND deleted_at IS NULL;`,
          [workoutExerciseId],
        );
        await insertSet(workoutExerciseId, siblings.length, normalized, at);
        await touch(workoutId, at);
      });
      return detail(await workoutById(workoutId));
    },

    async updateSet(workoutId, setId, measurements) {
      const workout = await workoutById(workoutId);
      const set = await setById(workoutId, setId);
      const parent = await workoutExerciseById(
        workoutId,
        set.workoutExerciseId,
      );
      const merged: SetMeasurements = {
        weightKg: set.weightKg,
        reps: set.reps,
        durationSeconds: set.durationSeconds,
        distanceMeters: set.distanceMeters,
        ...measurements,
      };
      // A completed set stays complete: editing it in the workout or
      // from History can never null out or invalidate its values.
      assertMeasurementsValid(
        await exerciseById(parent.exerciseId),
        merged,
        set.completedAt !== null,
      );
      // Re-saving identical measurements is not an edit.
      if (
        merged.weightKg === set.weightKg &&
        merged.reps === set.reps &&
        merged.durationSeconds === set.durationSeconds &&
        merged.distanceMeters === set.distanceMeters
      )
        return detail(await workoutById(workoutId));
      const at = isoNow();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          `UPDATE workout_sets
           SET weight_kg = ?, reps = ?, duration_seconds = ?,
               distance_meters = ?, updated_at = ?
           WHERE id = ?;`,
          [
            merged.weightKg,
            merged.reps,
            merged.durationSeconds,
            merged.distanceMeters,
            at,
            setId,
          ],
        );
        await touch(workout.id, at);
      });
      return detail(await workoutById(workoutId));
    },

    async removeSet(workoutId, setId) {
      const workout = await workoutById(workoutId);
      assertActive(workout);
      const set = await setById(workoutId, setId);
      const ownedRest = await ownsRunningRest(workoutId, [set.completedAt]);
      const at = isoNow();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          'UPDATE workout_sets SET deleted_at = ?, updated_at = ? WHERE id = ?;',
          [at, at, setId],
        );
        await renumberSets(set.workoutExerciseId, at);
        if (ownedRest) await clearRest(workoutId, at);
        else await touch(workoutId, at);
      });
      return detail(await workoutById(workoutId));
    },

    async completeSet(workoutId, setId) {
      const workout = await workoutById(workoutId);
      assertActive(workout);
      const set = await setById(workoutId, setId);
      // Idempotent, parity with the in-memory store: re-completing
      // keeps the original completedAt and running rest.
      if (set.completedAt !== null) return detail(await workoutById(workoutId));
      const parent = await workoutExerciseById(
        workoutId,
        set.workoutExerciseId,
      );
      const exercise = await exerciseById(parent.exerciseId);
      const measurements: SetMeasurements = {
        weightKg: set.weightKg,
        reps: set.reps,
        durationSeconds: set.durationSeconds,
        distanceMeters: set.distanceMeters,
      };
      if (!canCompleteSet(exercise.exerciseType, measurements))
        throw new WorkoutRepositoryError(
          'set-incomplete',
          'Fill in this set before completing it.',
        );
      await db.withTransactionAsync(async () => {
        // Strictly ordered completions (parity with in-memory): rest
        // ownership derives from completed_at, so a same-millisecond
        // completion must not tie with the latest live one.
        const latest = await db.getFirstAsync<{
          completed_at: string | null;
        }>(
          `SELECT MAX(s.completed_at) AS completed_at
           FROM workout_sets s
           JOIN workout_exercises e ON e.id = s.workout_exercise_id
           WHERE e.workout_id = ? AND e.deleted_at IS NULL
             AND s.deleted_at IS NULL;`,
          [workoutId],
        );
        const completedAt = nextCompletionTime(
          now(),
          latest?.completed_at ?? null,
        );
        const at = completedAt.toISOString();
        await db.runAsync(
          'UPDATE workout_sets SET completed_at = ?, updated_at = ? WHERE id = ?;',
          [at, at, setId],
        );
        await db.runAsync(
          `UPDATE workouts
           SET rest_duration_seconds = ?, rest_ends_at = ?, updated_at = ?
           WHERE id = ?;`,
          [
            parent.restSeconds,
            restEndsAt(completedAt, parent.restSeconds),
            at,
            workoutId,
          ],
        );
      });
      return detail(await workoutById(workoutId));
    },

    async uncompleteSet(workoutId, setId) {
      const workout = await workoutById(workoutId);
      assertActive(workout);
      const set = await setById(workoutId, setId);
      if (set.completedAt === null) return detail(await workoutById(workoutId));
      const wasLatest = await ownsRunningRest(workoutId, [set.completedAt]);
      const at = isoNow();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          'UPDATE workout_sets SET completed_at = NULL, updated_at = ? WHERE id = ?;',
          [at, setId],
        );
        if (wasLatest) await clearRest(workoutId, at);
        else await touch(workoutId, at);
      });
      return detail(await workoutById(workoutId));
    },

    async skipRest(workoutId) {
      const workout = await workoutById(workoutId);
      assertActive(workout);
      // Idempotent: skipping with no rest running changes nothing.
      if (workout.restEndsAt === null && workout.restDurationSeconds === null)
        return detail(workout);
      const at = isoNow();
      await db.runAsync(
        `UPDATE workouts
         SET rest_ends_at = NULL, rest_duration_seconds = NULL,
             updated_at = ?
         WHERE id = ?;`,
        [at, workoutId],
      );
      return detail(await workoutById(workoutId));
    },

    async finishWorkout(workoutId, title) {
      const workout = await workoutById(workoutId);
      if (workout.status !== 'active')
        throw new WorkoutRepositoryError(
          'workout-not-active',
          'Only an active workout can be finished.',
        );
      const at = isoNow();
      await db.runAsync(
        `UPDATE workouts
         SET status = 'finished', finished_at = ?, rest_ends_at = NULL,
             rest_duration_seconds = NULL,
             title = CASE WHEN ? THEN ? ELSE title END, updated_at = ?
         WHERE id = ?;`,
        [
          at,
          title !== undefined ? 1 : 0,
          normalizeWorkoutText(title),
          at,
          workoutId,
        ],
      );
      return detail(await workoutById(workoutId));
    },

    async discardWorkout(workoutId) {
      const workout = await workoutById(workoutId);
      if (workout.status !== 'active')
        throw new WorkoutRepositoryError(
          'workout-not-active',
          'Only an active workout can be discarded.',
        );
      await tombstoneWorkout(workoutId);
    },

    async deleteHistoryWorkout(workoutId) {
      const workout = await workoutById(workoutId);
      if (workout.status !== 'finished')
        throw new WorkoutRepositoryError(
          'workout-not-finished',
          'Only a finished workout can be deleted from History. Discard an active workout instead.',
        );
      await tombstoneWorkout(workoutId);
    },

    async renameWorkout(workoutId, title) {
      const workout = await workoutById(workoutId);
      // Idempotent: renaming to the current title (padding aside)
      // changes nothing.
      const normalized = normalizeWorkoutText(title);
      if (workout.title === normalized) return detail(workout);
      const at = isoNow();
      await db.runAsync(
        'UPDATE workouts SET title = ?, updated_at = ? WHERE id = ?;',
        [normalized, at, workoutId],
      );
      return detail(await workoutById(workoutId));
    },

    async previousHints(ownerUserId, exerciseId, currentWorkoutId) {
      // Prefilter in SQL (agent-019 draft-review note on PR #21): only
      // this owner's finished workouts that contain the exercise with
      // at least one completed set can supply hints, newest first.
      // The pure previousHints logic stays the authority on which
      // entry wins; this just stops loading all of History to find it.
      const rows = await db.getAllAsync<WorkoutRow>(
        `SELECT w.* FROM workouts w
         WHERE w.deleted_at IS NULL AND w.status = 'finished'
           AND w.owner_user_id IS ? AND w.id <> ?
           AND EXISTS (
             SELECT 1 FROM workout_exercises we
             JOIN workout_sets ws ON ws.workout_exercise_id = we.id
             WHERE we.workout_id = w.id AND we.exercise_id = ?
               AND we.deleted_at IS NULL AND ws.deleted_at IS NULL
               AND ws.completed_at IS NOT NULL)
         ORDER BY w.started_at DESC;`,
        [ownerUserId, currentWorkoutId, exerciseId],
      );
      const details = [];
      for (const row of rows) details.push(await detail(rowToWorkout(row)));
      return previousHints(details, exerciseId, currentWorkoutId, ownerUserId);
    },

    async getWeightUnit() {
      const row = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM local_settings WHERE key = 'weight-unit';",
      );
      return row?.value === 'lb' ? 'lb' : 'kg';
    },

    async setWeightUnit(unit: WeightUnit) {
      await db.runAsync(
        `INSERT INTO local_settings (key, value) VALUES ('weight-unit', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
        [unit],
      );
    },
  };
}
