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
import {
  moveToPosition,
  orderedByPosition,
  previousHints,
} from './workout-logic';

/**
 * Interim in-memory implementation of the workout repository.
 *
 * It exists so screens and logic can be built and tested against the
 * posted Slice 5 shape while the mobile DB migration version is
 * allocated on issue #18. It is explicitly not the acceptance-demo
 * data path: the demo runs on the local SQLite DB, where a workout in
 * progress survives app kill and relaunch. Nothing here persists.
 */
export interface InMemoryWorkoutStore {
  exercises: Exercise[];
  workouts: Workout[];
  workoutExercises: WorkoutExercise[];
  sets: WorkoutSet[];
  weightUnit: WeightUnit;
}

export function createInMemoryWorkoutRepository(
  options: {
    exercises?: readonly Exercise[];
    store?: InMemoryWorkoutStore;
    newId?: () => string;
    now?: () => Date;
  } = {},
): WorkoutRepository & ExercisePickerSource {
  const store: InMemoryWorkoutStore = options.store ?? {
    exercises: [...(options.exercises ?? [])],
    workouts: [],
    workoutExercises: [],
    sets: [],
    weightUnit: 'kg',
  };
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

  function exerciseById(exerciseId: string): Exercise {
    const exercise = store.exercises.find((row) => row.id === exerciseId);
    if (!exercise)
      throw new WorkoutRepositoryError(
        'exercise-not-found',
        'That exercise is no longer available on this device.',
      );
    return exercise;
  }

  function workoutById(workoutId: string): Workout {
    const workout = store.workouts.find(
      (row) => row.id === workoutId && row.deletedAt === null,
    );
    if (!workout)
      throw new WorkoutRepositoryError(
        'workout-not-found',
        'That workout is no longer available on this device.',
      );
    return workout;
  }

  function detail(workout: Workout): WorkoutDetail {
    const exercises = orderedByPosition(
      store.workoutExercises.filter((row) => row.workoutId === workout.id),
    ).map((workoutExercise) => ({
      workoutExercise: { ...workoutExercise },
      exercise: { ...exerciseById(workoutExercise.exerciseId) },
      sets: orderedByPosition(
        store.sets.filter(
          (row) => row.workoutExerciseId === workoutExercise.id,
        ),
      ).map((set) => ({ ...set })),
    }));
    return { workout: { ...workout }, exercises };
  }

  function touch(workout: Workout, at?: string): void {
    workout.updatedAt = at ?? isoNow();
  }

  function workoutExerciseById(
    workoutId: string,
    workoutExerciseId: string,
  ): WorkoutExercise {
    const row = store.workoutExercises.find(
      (candidate) =>
        candidate.id === workoutExerciseId &&
        candidate.workoutId === workoutId &&
        candidate.deletedAt === null,
    );
    if (!row)
      throw new WorkoutRepositoryError(
        'exercise-not-found',
        'That exercise is no longer in this workout.',
      );
    return row;
  }

  function setById(workoutId: string, setId: string): WorkoutSet {
    const set = store.sets.find(
      (candidate) => candidate.id === setId && candidate.deletedAt === null,
    );
    if (!set)
      throw new WorkoutRepositoryError(
        'set-not-found',
        'That set is no longer in this workout.',
      );
    workoutExerciseById(workoutId, set.workoutExerciseId);
    return set;
  }

  /**
   * The running rest belongs to the most recently completed live set
   * (derived from persisted completedAt, no extra column): clearing
   * that set — uncomplete, remove set, or remove its exercise — ends
   * the rest; clearing an earlier set keeps it.
   */
  function ownsRunningRest(
    workoutId: string,
    completedAts: readonly (string | null)[],
  ): boolean {
    const latest = store.sets
      .filter((candidate) => candidate.deletedAt === null)
      .filter((candidate) =>
        store.workoutExercises.some(
          (row) =>
            row.id === candidate.workoutExerciseId &&
            row.workoutId === workoutId &&
            row.deletedAt === null,
        ),
      )
      .reduce<string | null>(
        (acc, candidate) =>
          candidate.completedAt !== null &&
          (acc === null || candidate.completedAt > acc)
            ? candidate.completedAt
            : acc,
        null,
      );
    return latest !== null && completedAts.includes(latest);
  }

  function clearRest(workout: Workout): void {
    workout.restEndsAt = null;
    workout.restDurationSeconds = null;
  }

  function tombstoneWorkout(workout: Workout): void {
    const at = isoNow();
    workout.deletedAt = at;
    workout.restEndsAt = null;
    workout.restDurationSeconds = null;
    workout.updatedAt = at;
    for (const row of store.workoutExercises.filter(
      (candidate) => candidate.workoutId === workout.id,
    )) {
      if (row.deletedAt === null) {
        row.deletedAt = at;
        row.updatedAt = at;
      }
      for (const set of store.sets.filter(
        (candidate) => candidate.workoutExerciseId === row.id,
      )) {
        if (set.deletedAt === null) {
          set.deletedAt = at;
          set.updatedAt = at;
        }
      }
    }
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

  return {
    async listPickerExercises(ownerUserId) {
      return store.exercises
        .filter(
          (exercise) =>
            exercise.deletedAt === null &&
            exerciseVisibleTo(exercise, ownerUserId),
        )
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((exercise) => ({ ...exercise }));
    },

    async getActiveWorkout(ownerUserId) {
      const active = store.workouts.find(
        (row) =>
          row.status === 'active' &&
          row.deletedAt === null &&
          row.ownerUserId === ownerUserId,
      );
      return active ? detail(active) : null;
    },

    async startWorkout(ownerUserId, options = {}) {
      const existing = store.workouts.find(
        (row) =>
          row.status === 'active' &&
          row.deletedAt === null &&
          row.ownerUserId === ownerUserId,
      );
      if (existing)
        throw new WorkoutRepositoryError(
          'active-workout-exists',
          'A workout is already in progress.',
        );
      // Validate every copied exercise before writing anything, so a
      // template-started workout is created atomically or not at all.
      for (const entry of options.exercises ?? []) {
        const exercise = exerciseById(entry.exerciseId);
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
      const workout: Workout = {
        id: newId(),
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
        ownerUserId,
        sourceTemplateId: options.sourceTemplateId ?? null,
        title: normalizeWorkoutText(options.title),
        notes: normalizeWorkoutText(options.notes),
        status: 'active',
        startedAt: at,
        finishedAt: null,
        restEndsAt: null,
        restDurationSeconds: null,
      };
      store.workouts.push(workout);
      (options.exercises ?? []).forEach((entry, position) => {
        const workoutExercise: WorkoutExercise = {
          id: newId(),
          createdAt: at,
          updatedAt: at,
          deletedAt: null,
          workoutId: workout.id,
          exerciseId: entry.exerciseId,
          position,
          restSeconds: resolveRestSeconds(entry.restSeconds),
          notes: normalizeWorkoutText(entry.notes),
        };
        store.workoutExercises.push(workoutExercise);
        (entry.sets ?? []).forEach((measurements, setPosition) => {
          store.sets.push({
            id: newId(),
            createdAt: at,
            updatedAt: at,
            deletedAt: null,
            workoutExerciseId: workoutExercise.id,
            position: setPosition,
            ...normalizeMeasurements(measurements),
            completedAt: null,
          });
        });
      });
      return detail(workout);
    },

    async getWorkout(workoutId) {
      const workout = store.workouts.find(
        (row) => row.id === workoutId && row.deletedAt === null,
      );
      return workout ? detail(workout) : null;
    },

    async listHistory(ownerUserId) {
      return store.workouts
        .filter(
          (row) =>
            row.status === 'finished' &&
            row.deletedAt === null &&
            row.ownerUserId === ownerUserId,
        )
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
        .map((workout) => detail(workout));
    },

    async addExercise(workoutId, exerciseId, options = {}) {
      const workout = workoutById(workoutId);
      assertActive(workout);
      const exercise = exerciseById(exerciseId);
      if (
        exercise.deletedAt !== null ||
        !exerciseVisibleTo(exercise, workout.ownerUserId)
      )
        throw new WorkoutRepositoryError(
          'exercise-not-found',
          'That exercise is no longer available on this device.',
        );
      const at = isoNow();
      const siblings = orderedByPosition(
        store.workoutExercises.filter((row) => row.workoutId === workoutId),
      );
      store.workoutExercises.push({
        id: newId(),
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
        workoutId,
        exerciseId,
        position: siblings.length,
        restSeconds: resolveRestSeconds(options.restSeconds),
        notes: normalizeWorkoutText(options.notes),
      });
      touch(workout);
      return detail(workout);
    },

    async removeExercise(workoutId, workoutExerciseId) {
      const workout = workoutById(workoutId);
      assertActive(workout);
      const row = workoutExerciseById(workoutId, workoutExerciseId);
      const ownedRest = ownsRunningRest(
        workoutId,
        store.sets
          .filter(
            (candidate) =>
              candidate.workoutExerciseId === row.id &&
              candidate.deletedAt === null,
          )
          .map((candidate) => candidate.completedAt),
      );
      const at = isoNow();
      if (ownedRest) clearRest(workout);
      row.deletedAt = at;
      row.updatedAt = at;
      for (const set of store.sets.filter(
        (candidate) => candidate.workoutExerciseId === row.id,
      )) {
        if (set.deletedAt === null) {
          set.deletedAt = at;
          set.updatedAt = at;
        }
      }
      orderedByPosition(
        store.workoutExercises.filter(
          (candidate) => candidate.workoutId === workoutId,
        ),
      ).forEach((sibling, position) => {
        if (sibling.position !== position) {
          sibling.position = position;
          sibling.updatedAt = at;
        }
      });
      touch(workout);
      return detail(workout);
    },

    async moveExercise(workoutId, workoutExerciseId, toIndex) {
      const workout = workoutById(workoutId);
      assertActive(workout);
      assertMoveIndex(toIndex);
      workoutExerciseById(workoutId, workoutExerciseId);
      const at = isoNow();
      const moved = moveToPosition(
        orderedByPosition(
          store.workoutExercises.filter((row) => row.workoutId === workoutId),
        ),
        workoutExerciseId,
        toIndex,
      );
      // Moving to the position already occupied changes nothing:
      // no updated_at churn on any row or the workout.
      const changed = moved.filter((row) => {
        const stored = store.workoutExercises.find(
          (candidate) => candidate.id === row.id,
        );
        return stored !== undefined && stored.position !== row.position;
      });
      if (changed.length === 0) return detail(workout);
      for (const row of changed) {
        const stored = store.workoutExercises.find(
          (candidate) => candidate.id === row.id,
        )!;
        stored.position = row.position;
        stored.updatedAt = at;
      }
      touch(workout);
      return detail(workout);
    },

    async addSet(workoutId, workoutExerciseId, measurements = {}) {
      const workout = workoutById(workoutId);
      assertActive(workout);
      const parent = workoutExerciseById(workoutId, workoutExerciseId);
      const normalized = normalizeMeasurements(measurements);
      assertMeasurementsValid(
        exerciseById(parent.exerciseId),
        normalized,
        false,
      );
      const at = isoNow();
      const siblings = orderedByPosition(
        store.sets.filter((row) => row.workoutExerciseId === workoutExerciseId),
      );
      store.sets.push({
        id: newId(),
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
        workoutExerciseId,
        position: siblings.length,
        ...normalized,
        completedAt: null,
      });
      touch(workout);
      return detail(workout);
    },

    async updateSet(workoutId, setId, measurements) {
      const workout = workoutById(workoutId);
      const set = setById(workoutId, setId);
      const parent = workoutExerciseById(workoutId, set.workoutExerciseId);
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
        exerciseById(parent.exerciseId),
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
        return detail(workout);
      Object.assign(set, merged);
      set.updatedAt = isoNow();
      touch(workout);
      return detail(workout);
    },

    async removeSet(workoutId, setId) {
      const workout = workoutById(workoutId);
      assertActive(workout);
      const set = setById(workoutId, setId);
      const ownedRest = ownsRunningRest(workoutId, [set.completedAt]);
      const at = isoNow();
      if (ownedRest) clearRest(workout);
      set.deletedAt = at;
      set.updatedAt = at;
      orderedByPosition(
        store.sets.filter(
          (row) => row.workoutExerciseId === set.workoutExerciseId,
        ),
      ).forEach((sibling, position) => {
        if (sibling.position !== position) {
          sibling.position = position;
          sibling.updatedAt = at;
        }
      });
      touch(workout);
      return detail(workout);
    },

    async completeSet(workoutId, setId) {
      const workout = workoutById(workoutId);
      assertActive(workout);
      const set = setById(workoutId, setId);
      // Idempotent: a stale double-tap/retry on an already-completed
      // set keeps the original completedAt and running rest instead
      // of re-stamping completion (which would steal rest ownership)
      // and restarting the timer.
      if (set.completedAt !== null) return detail(workout);
      const parent = workoutExerciseById(workoutId, set.workoutExerciseId);
      const exercise = exerciseById(parent.exerciseId);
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
      const latestCompletedAt = store.sets
        .filter(
          (candidate) =>
            candidate.deletedAt === null &&
            candidate.completedAt !== null &&
            store.workoutExercises.some(
              (row) =>
                row.id === candidate.workoutExerciseId &&
                row.workoutId === workoutId &&
                row.deletedAt === null,
            ),
        )
        .reduce<string | null>(
          (acc, candidate) =>
            acc === null || candidate.completedAt! > acc
              ? candidate.completedAt
              : acc,
          null,
        );
      const completedAt = nextCompletionTime(now(), latestCompletedAt);
      set.completedAt = completedAt.toISOString();
      set.updatedAt = set.completedAt;
      workout.restDurationSeconds = parent.restSeconds;
      workout.restEndsAt = restEndsAt(completedAt, parent.restSeconds);
      touch(workout, set.completedAt);
      return detail(workout);
    },

    async uncompleteSet(workoutId, setId) {
      const workout = workoutById(workoutId);
      assertActive(workout);
      const set = setById(workoutId, setId);
      if (set.completedAt === null) return detail(workout);
      const wasLatest = ownsRunningRest(workoutId, [set.completedAt]);
      set.completedAt = null;
      set.updatedAt = isoNow();
      if (wasLatest) clearRest(workout);
      touch(workout);
      return detail(workout);
    },

    async skipRest(workoutId) {
      const workout = workoutById(workoutId);
      assertActive(workout);
      // Idempotent: skipping with no rest running changes nothing.
      if (workout.restEndsAt === null && workout.restDurationSeconds === null)
        return detail(workout);
      workout.restEndsAt = null;
      workout.restDurationSeconds = null;
      touch(workout);
      return detail(workout);
    },

    async finishWorkout(workoutId, title) {
      const workout = workoutById(workoutId);
      if (workout.status !== 'active')
        throw new WorkoutRepositoryError(
          'workout-not-active',
          'Only an active workout can be finished.',
        );
      const at = isoNow();
      workout.status = 'finished';
      workout.finishedAt = at;
      workout.restEndsAt = null;
      workout.restDurationSeconds = null;
      if (title !== undefined) workout.title = normalizeWorkoutText(title);
      workout.updatedAt = at;
      return detail(workout);
    },

    async discardWorkout(workoutId) {
      const workout = workoutById(workoutId);
      if (workout.status !== 'active')
        throw new WorkoutRepositoryError(
          'workout-not-active',
          'Only an active workout can be discarded.',
        );
      tombstoneWorkout(workout);
    },

    async deleteHistoryWorkout(workoutId) {
      const workout = workoutById(workoutId);
      if (workout.status !== 'finished')
        throw new WorkoutRepositoryError(
          'workout-not-finished',
          'Only a finished workout can be deleted from History. Discard an active workout instead.',
        );
      tombstoneWorkout(workout);
    },

    async renameWorkout(workoutId, title) {
      const workout = workoutById(workoutId);
      // Idempotent: renaming to the current title (padding aside)
      // changes nothing.
      const normalized = normalizeWorkoutText(title);
      if (workout.title === normalized) return detail(workout);
      workout.title = normalized;
      touch(workout);
      return detail(workout);
    },

    async previousHints(ownerUserId, exerciseId, currentWorkoutId) {
      const details = store.workouts
        .filter((row) => row.deletedAt === null)
        .map((workout) => detail(workout));
      return previousHints(details, exerciseId, currentWorkoutId, ownerUserId);
    },

    async getWeightUnit() {
      return store.weightUnit;
    },

    async setWeightUnit(unit) {
      store.weightUnit = unit;
    },
  };
}
