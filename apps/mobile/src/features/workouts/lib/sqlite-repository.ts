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
 * versions are never self-picked. Under avuny's C-for-wiring grant
 * (#18 comment 7670264506) this SQL is appended unchanged to
 * LOCAL_MIGRATIONS as version 5 (pinned identical by test); merge
 * order is v3 -> v4 -> v5 -> v6 -> v7, and v5 must not merge ahead
 * of agent-019's v4, which creates the `exercises` table these
 * foreign keys reference. The Workout/History containers use this
 * store via `getLocalWorkoutRepository()`.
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
  /**
   * A transaction on the connection, handing its body the handle that bypasses
   * the connection queue: the statements inside a transaction are already in it,
   * so queueing them would deadlock them behind it (#292).
   */
  withTransactionAsync(
    task: (tx: WorkoutsSqliteDb) => Promise<void>,
  ): Promise<void>;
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

/**
 * One queue for every write in this store (#240).
 *
 * A device fires writes back to back: a set field's `onChangeText` starts a
 * write per keystroke, and two characters arrive about fifty milliseconds
 * apart. Nothing serialised them, so the second write's transaction began while
 * the first was still open and SQLite rejected it with "cannot start a
 * transaction within a transaction" - and the set row was never created. The
 * unit suite never saw it because every test awaited each write before starting
 * the next one, and the device does not.
 *
 * A queued write waits for the one before it and runs in the order the calls
 * were made. Writes only: a read holds no transaction and must not wait behind
 * one.
 */
function createWriteQueue(): {
  enqueue: <T>(task: () => Promise<T>) => Promise<T>;
  idle: () => Promise<void>;
} {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    enqueue<T>(task: () => Promise<T>): Promise<T> {
      const result = tail.then(task, task);
      tail = result.then(
        () => undefined,
        () => undefined,
      );
      return result;
    },
    /** Resolves once every write queued so far has finished. */
    idle: () =>
      tail.then(
        () => undefined,
        () => undefined,
      ),
  };
}

/**
 * The methods that write. Every one of them goes through the queue at the
 * boundary below, so no caller can start a write around it, and a write added
 * later is a one-line addition to this list rather than a discipline.
 */
const WRITE_METHODS = [
  'startWorkout',
  'addExercise',
  'removeExercise',
  'moveExercise',
  'addSet',
  'updateSet',
  'removeSet',
  'completeSet',
  'uncompleteSet',
  'skipRest',
  'finishWorkout',
  'discardWorkout',
  'deleteHistoryWorkout',
  'renameWorkout',
  'setWeightUnit',
] as const;

/**
 * Reads, which wait for the queue before they answer.
 *
 * A screen starts a write and does not await it (`void run(...)`), then the next
 * render reads the store. Without this, that read overtakes the queued write and
 * answers with the value from before the keystroke - a field that settles on an
 * older number while the write lands a moment later. Waiting here is the cheap
 * fix and the honest one: the read is answered from committed data, in the order
 * the user caused it. Reads are not queued against each other, only against
 * writes, and none of them is called from inside a write.
 */
const READ_METHODS = [
  'getActiveWorkout',
  'getWorkout',
  'listHistory',
  'previousHints',
  'listPickerExercises',
  'getWeightUnit',
] as const;

/**
 * Returns the repository with every write queued and every read behind it.
 *
 * Why this queue still exists now that the connection has one (#292). They
 * serialise different things, and the difference is the reason both are here:
 *
 * - The connection queue orders STATEMENTS. A statement issued while another is
 *   running waits for it, and a transaction holds the queue for its whole body.
 *   That is what stops another module's write joining a workout transaction.
 * - This queue orders CALLS. `void addSet(...)` is enqueued the moment it is
 *   called, so a read issued on the next line runs after it - before the write
 *   has even reached the connection queue. Without that, a read can win the race
 *   to enqueue and answer from data older than the keystroke the user just made,
 *   which is the defect `sqlite-repository.test.ts` names ("a read cannot
 *   overtake a queued write").
 *
 * The order between them is fixed - this queue is outermost and never runs
 * inside a connection-queue task - so two levels cannot deadlock against each
 * other. Removing this one would put call-order back in the hands of whoever
 * issues the first statement.
 */
function serializeWrites<T extends object>(
  repository: T,
  writeMethods: readonly (keyof T)[],
  readMethods: readonly (keyof T)[],
): T {
  const queue = createWriteQueue();
  const wrapped = { ...repository } as Record<keyof T, unknown>;
  for (const method of writeMethods) {
    const original = repository[method] as unknown as (
      ...args: unknown[]
    ) => Promise<unknown>;
    wrapped[method] = (...args: unknown[]) =>
      queue.enqueue(() => original.apply(repository, args));
  }
  for (const method of readMethods) {
    const original = repository[method] as unknown as (
      ...args: unknown[]
    ) => Promise<unknown>;
    wrapped[method] = async (...args: unknown[]) => {
      await queue.idle();
      return original.apply(repository, args);
    };
  }
  return wrapped as T;
}

/**
 * Diagnostic (#266): read the session's set rows back out of SQLite and log
 * them, so a device leg can show what the STORE holds rather than what the app
 * computed from memory. `sets=1/1` is the app's summary of itself; this line is
 * a query against the table.
 *
 * Temporary. It comes out before dev, in the same change that removes the
 * `txn:` lines - it exists because a release build cannot be read from the
 * outside (`run-as` needs a debuggable app) and the row is the one piece of
 * evidence the harness cannot get any other way.
 */
const STORE_READ_BACK = true;
async function logStoreRows(
  handle: WorkoutsSqliteDb,
  workoutId: string,
): Promise<void> {
  if (!STORE_READ_BACK) return;
  try {
    const rows = await handle.getAllAsync<{
      id: string;
      weight_kg: number | null;
      reps: number | null;
      completed_at: string | null;
      deleted_at: string | null;
    }>(
      `SELECT s.id, s.weight_kg, s.reps, s.completed_at, s.deleted_at
       FROM workout_sets s
       JOIN workout_exercises e ON e.id = s.workout_exercise_id
       WHERE e.workout_id = ? AND s.deleted_at IS NULL
       ORDER BY e.position, s.position;`,
      [workoutId],
    );
    for (const row of rows) {
      console.log(
        `[workout] store: session=${workoutId} set=${row.id} weight=${row.weight_kg ?? ''} reps=${row.reps ?? ''} completed=${row.completed_at === null ? 'no' : 'yes'}`,
      );
    }
    console.log(`[workout] store: session=${workoutId} rows=${rows.length}`);
  } catch (error) {
    console.log(`[workout] store: read failed ${String(error)}`);
  }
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

  /**
   * Runs a multi-statement write atomically, on the one connection.
   *
   * This used to run on `withExclusiveTransactionAsync`, which opens a SECOND
   * connection to `workout.db`, runs the transaction on it and closes it when
   * the callback returns. On a device that produced a use-after-release: the
   * write path logged
   *
   *   [workout] write failed  Error: Call to function
   *   'NativeDatabase.prepareAsync' has been rejected.
   *   Caused by: Cannot use shared object that was already released
   *
   * on the first tap after typing, and the set only landed on a retry (run at
   * the integration head, en light, 15:03:43Z). A statement was still in flight
   * on a connection the transaction had already closed.
   *
   * Nothing is lost by not opening it: every write in this store is already
   * serialised by the queue below, and every read waits for that queue before it
   * answers, so no query can land inside the transaction either way. One
   * connection means one connection - the rule `db/sqlite.ts` states, now
   * including transactions.
   */
  async function atomically(
    task: (tx: WorkoutsSqliteDb) => Promise<void>,
    label = 'txn',
  ): Promise<void> {
    // Diagnostics, unconditional and temporary (#266): at 022666e the app logged
    // no `[workout]` line at all on a device, so a grep for the old error cannot
    // tell a working write from a silent one. These two lines say whether the
    // transaction was entered and whether it ever resolved; the catch says so
    // when it throws. They change no behaviour.
    console.log(`[workout] txn: begin ${label}`);
    try {
      await db.withTransactionAsync(async (tx) => {
        await tx.execAsync('PRAGMA busy_timeout = 5000;');
        await task(tx);
      });
      console.log(`[workout] txn: end ${label}`);
    } catch (error) {
      console.log(`[workout] txn: threw ${label} ${String(error)}`);
      throw error;
    }
  }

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

  async function touch(
    x: WorkoutsSqliteDb,
    workoutId: string,
    at: string,
  ): Promise<void> {
    await x.runAsync('UPDATE workouts SET updated_at = ? WHERE id = ?;', [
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

  async function clearRest(
    x: WorkoutsSqliteDb,
    workoutId: string,
    at: string,
  ): Promise<void> {
    await x.runAsync(
      `UPDATE workouts
       SET rest_ends_at = NULL, rest_duration_seconds = NULL,
           updated_at = ?
       WHERE id = ?;`,
      [at, workoutId],
    );
  }

  async function tombstoneWorkout(
    x: WorkoutsSqliteDb,
    workoutId: string,
  ): Promise<void> {
    const at = isoNow();
    await atomically(async (tx) => {
      await tx.runAsync(
        `UPDATE workouts
         SET deleted_at = ?, rest_ends_at = NULL,
             rest_duration_seconds = NULL, updated_at = ?
         WHERE id = ?;`,
        [at, at, workoutId],
      );
      await tx.runAsync(
        `UPDATE workout_sets
         SET deleted_at = COALESCE(deleted_at, ?),
             updated_at = CASE WHEN deleted_at IS NULL THEN ? ELSE updated_at END
         WHERE workout_exercise_id IN
           (SELECT id FROM workout_exercises WHERE workout_id = ?);`,
        [at, at, workoutId],
      );
      await tx.runAsync(
        `UPDATE workout_exercises
         SET deleted_at = COALESCE(deleted_at, ?),
             updated_at = CASE WHEN deleted_at IS NULL THEN ? ELSE updated_at END
         WHERE workout_id = ?;`,
        [at, at, workoutId],
      );
    }, 'tombstoneWorkout');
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
    x: WorkoutsSqliteDb,
    workoutId: string,
    exerciseId: string,
    position: number,
    restSeconds: number,
    notes: string | null,
    at: string,
  ): Promise<string> {
    const id = newId();
    await x.runAsync(
      `INSERT INTO workout_exercises
         (id, created_at, updated_at, deleted_at, workout_id,
          exercise_id, position, rest_seconds, notes)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?);`,
      [id, at, at, workoutId, exerciseId, position, restSeconds, notes],
    );
    return id;
  }

  async function insertSet(
    x: WorkoutsSqliteDb,
    workoutExerciseId: string,
    position: number,
    measurements: SetMeasurements,
    at: string,
  ): Promise<void> {
    await x.runAsync(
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
  async function renumberEntries(
    x: WorkoutsSqliteDb,
    workoutId: string,
    at: string,
  ): Promise<void> {
    const rows = await x.getAllAsync<WorkoutExerciseRow>(
      `SELECT * FROM workout_exercises
       WHERE workout_id = ? AND deleted_at IS NULL
       ORDER BY position ASC;`,
      [workoutId],
    );
    for (const [position, row] of rows.entries())
      if (row.position !== position)
        await x.runAsync(
          'UPDATE workout_exercises SET position = ?, updated_at = ? WHERE id = ?;',
          [position, at, row.id],
        );
  }

  async function renumberSets(
    x: WorkoutsSqliteDb,
    workoutExerciseId: string,
    at: string,
  ): Promise<void> {
    const rows = await x.getAllAsync<WorkoutSetRow>(
      `SELECT * FROM workout_sets
       WHERE workout_exercise_id = ? AND deleted_at IS NULL
       ORDER BY position ASC;`,
      [workoutExerciseId],
    );
    for (const [position, row] of rows.entries())
      if (row.position !== position)
        await x.runAsync(
          'UPDATE workout_sets SET position = ?, updated_at = ? WHERE id = ?;',
          [position, at, row.id],
        );
  }

  const repository: SqliteWorkoutRepository = {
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
        await atomically(async (tx) => {
          const existing = await tx.getFirstAsync<{ id: string }>(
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
          await tx.runAsync(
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
              tx,
              workoutId,
              entry.exerciseId,
              position,
              resolveRestSeconds(entry.restSeconds),
              normalizeWorkoutText(entry.notes),
              at,
            );
            for (const [setPosition, planned] of (entry.sets ?? []).entries())
              await insertSet(
                tx,
                entryId,
                setPosition,
                normalizeMeasurements(planned),
                at,
              );
          }
        }, 'startWorkout');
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
      await atomically(async (tx) => {
        const siblings = await tx.getAllAsync<{ id: string }>(
          `SELECT id FROM workout_exercises
           WHERE workout_id = ? AND deleted_at IS NULL;`,
          [workoutId],
        );
        await insertEntry(
          tx,
          workoutId,
          exerciseId,
          siblings.length,
          resolveRestSeconds(addOptions.restSeconds),
          normalizeWorkoutText(addOptions.notes),
          at,
        );
        await touch(tx, workoutId, at);
      }, 'addExercise');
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
      await atomically(async (tx) => {
        await tx.runAsync(
          `UPDATE workout_sets
           SET deleted_at = COALESCE(deleted_at, ?),
             updated_at = CASE WHEN deleted_at IS NULL THEN ? ELSE updated_at END
           WHERE workout_exercise_id = ?;`,
          [at, at, workoutExerciseId],
        );
        await tx.runAsync(
          `UPDATE workout_exercises
           SET deleted_at = ?, updated_at = ? WHERE id = ?;`,
          [at, at, workoutExerciseId],
        );
        await renumberEntries(tx, workoutId, at);
        if (ownedRest) await clearRest(tx, workoutId, at);
        else await touch(tx, workoutId, at);
      }, 'removeExercise');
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
      await atomically(async (tx) => {
        for (const row of changed)
          await tx.runAsync(
            'UPDATE workout_exercises SET position = ?, updated_at = ? WHERE id = ?;',
            [row.position, at, row.id],
          );
        await touch(tx, workoutId, at);
      }, 'moveExercise');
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
      await atomically(async (tx) => {
        const siblings = await tx.getAllAsync<{ id: string }>(
          `SELECT id FROM workout_sets
           WHERE workout_exercise_id = ? AND deleted_at IS NULL;`,
          [workoutExerciseId],
        );
        await insertSet(tx, workoutExerciseId, siblings.length, normalized, at);
        await touch(tx, workoutId, at);
      }, 'addSet');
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
      // One statement for the set itself, then the workout's bookkeeping.
      // Wrapping these in a transaction bought nothing - each statement records
      // its own outbox row through the sync triggers - and a transaction here
      // was the thing a keystroke collided with (#240).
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
      await touch(db, workout.id, at);
      // The tap's effect, in the app's own words: the values this write
      // persisted, not the string the field was handed. The capture harness
      // verifies a tap by the line it produces, because a tap that lands on
      // nothing and a tap that lands look identical in the transcript (#240).
      console.log(
        `[workout] set: id=${setId} weight=${merged.weightKg ?? ''} reps=${merged.reps ?? ''}`,
      );
      return detail(await workoutById(workoutId));
    },

    async removeSet(workoutId, setId) {
      const workout = await workoutById(workoutId);
      assertActive(workout);
      const set = await setById(workoutId, setId);
      const ownedRest = await ownsRunningRest(workoutId, [set.completedAt]);
      const at = isoNow();
      await atomically(async (tx) => {
        await tx.runAsync(
          'UPDATE workout_sets SET deleted_at = ?, updated_at = ? WHERE id = ?;',
          [at, at, setId],
        );
        await renumberSets(tx, set.workoutExerciseId, at);
        if (ownedRest) await clearRest(tx, workoutId, at);
        else await touch(tx, workoutId, at);
      }, 'removeSet');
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
      await atomically(async (tx) => {
        // Strictly ordered completions (parity with in-memory): rest
        // ownership derives from completed_at, so a same-millisecond
        // completion must not tie with the latest live one.
        const latest = await tx.getFirstAsync<{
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
        await tx.runAsync(
          'UPDATE workout_sets SET completed_at = ?, updated_at = ? WHERE id = ?;',
          [at, at, setId],
        );
        await tx.runAsync(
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
      }, 'completeSet');
      await logStoreRows(db, workoutId);
      return detail(await workoutById(workoutId));
    },

    async uncompleteSet(workoutId, setId) {
      const workout = await workoutById(workoutId);
      assertActive(workout);
      const set = await setById(workoutId, setId);
      if (set.completedAt === null) return detail(await workoutById(workoutId));
      const wasLatest = await ownsRunningRest(workoutId, [set.completedAt]);
      const at = isoNow();
      await atomically(async (tx) => {
        await tx.runAsync(
          'UPDATE workout_sets SET completed_at = NULL, updated_at = ? WHERE id = ?;',
          [at, setId],
        );
        if (wasLatest) await clearRest(tx, workoutId, at);
        else await touch(tx, workoutId, at);
      }, 'uncompleteSet');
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
      console.log(`[workout] session: finished id=${workoutId}`);
      return detail(await workoutById(workoutId));
    },

    async discardWorkout(workoutId) {
      const workout = await workoutById(workoutId);
      if (workout.status !== 'active')
        throw new WorkoutRepositoryError(
          'workout-not-active',
          'Only an active workout can be discarded.',
        );
      await tombstoneWorkout(db, workoutId);
    },

    async deleteHistoryWorkout(workoutId) {
      const workout = await workoutById(workoutId);
      if (workout.status !== 'finished')
        throw new WorkoutRepositoryError(
          'workout-not-finished',
          'Only a finished workout can be deleted from History. Discard an active workout instead.',
        );
      await tombstoneWorkout(db, workoutId);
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

  // Every write goes through one queue from here on; nothing outside this
  // function can reach an unqueued write path.
  return serializeWrites(repository, WRITE_METHODS, READ_METHODS);
}
