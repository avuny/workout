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
  WorkoutRepositoryError,
  type ExercisePickerSource,
  type WorkoutRepository,
} from './repository';
import { canCompleteSet, EMPTY_SET_MEASUREMENTS } from './set-inputs';
import { DEFAULT_REST_SECONDS, restEndsAt } from './timing';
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

  function touch(workout: Workout): void {
    workout.updatedAt = isoNow();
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

  function tombstoneWorkout(workout: Workout): void {
    const at = isoNow();
    workout.deletedAt = at;
    workout.restEndsAt = null;
    workout.restDurationSeconds = null;
    workout.updatedAt = at;
    for (const row of store.workoutExercises.filter(
      (candidate) => candidate.workoutId === workout.id,
    )) {
      row.deletedAt ??= at;
      row.updatedAt = at;
      for (const set of store.sets.filter(
        (candidate) => candidate.workoutExerciseId === row.id,
      )) {
        set.deletedAt ??= at;
        set.updatedAt = at;
      }
    }
  }

  return {
    async listPickerExercises() {
      return store.exercises
        .filter((exercise) => exercise.deletedAt === null)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((exercise) => ({ ...exercise }));
    },

    async getActiveWorkout() {
      const active = store.workouts.find(
        (row) => row.status === 'active' && row.deletedAt === null,
      );
      return active ? detail(active) : null;
    },

    async startWorkout(ownerUserId, options = {}) {
      const existing = store.workouts.find(
        (row) => row.status === 'active' && row.deletedAt === null,
      );
      if (existing)
        throw new WorkoutRepositoryError(
          'active-workout-exists',
          'A workout is already in progress.',
        );
      // Validate every copied exercise before writing anything, so a
      // routine-started workout is created atomically or not at all.
      for (const entry of options.exercises ?? []) {
        const exercise = exerciseById(entry.exerciseId);
        if (exercise.deletedAt !== null)
          throw new WorkoutRepositoryError(
            'exercise-not-found',
            'That exercise is no longer available on this device.',
          );
      }
      const at = isoNow();
      const workout: Workout = {
        id: newId(),
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
        ownerUserId,
        sourceRoutineId: options.sourceRoutineId ?? null,
        title: options.title ?? null,
        notes: options.notes ?? null,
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
          restSeconds: entry.restSeconds ?? DEFAULT_REST_SECONDS,
          notes: entry.notes ?? null,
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
            ...EMPTY_SET_MEASUREMENTS,
            ...measurements,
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

    async listHistory() {
      return store.workouts
        .filter((row) => row.status === 'finished' && row.deletedAt === null)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
        .map((workout) => detail(workout));
    },

    async addExercise(workoutId, exerciseId, options = {}) {
      const workout = workoutById(workoutId);
      const exercise = exerciseById(exerciseId);
      if (exercise.deletedAt !== null)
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
        restSeconds: options.restSeconds ?? DEFAULT_REST_SECONDS,
        notes: options.notes ?? null,
      });
      touch(workout);
      return detail(workout);
    },

    async removeExercise(workoutId, workoutExerciseId) {
      const workout = workoutById(workoutId);
      const row = workoutExerciseById(workoutId, workoutExerciseId);
      const at = isoNow();
      row.deletedAt = at;
      row.updatedAt = at;
      for (const set of store.sets.filter(
        (candidate) => candidate.workoutExerciseId === row.id,
      )) {
        set.deletedAt ??= at;
        set.updatedAt = at;
      }
      orderedByPosition(
        store.workoutExercises.filter(
          (candidate) => candidate.workoutId === workoutId,
        ),
      ).forEach((sibling, position) => {
        sibling.position = position;
        sibling.updatedAt = at;
      });
      touch(workout);
      return detail(workout);
    },

    async moveExercise(workoutId, workoutExerciseId, toIndex) {
      const workout = workoutById(workoutId);
      workoutExerciseById(workoutId, workoutExerciseId);
      const at = isoNow();
      const moved = moveToPosition(
        orderedByPosition(
          store.workoutExercises.filter((row) => row.workoutId === workoutId),
        ),
        workoutExerciseId,
        toIndex,
      );
      for (const row of moved) {
        const stored = store.workoutExercises.find(
          (candidate) => candidate.id === row.id,
        );
        if (stored) {
          stored.position = row.position;
          stored.updatedAt = at;
        }
      }
      touch(workout);
      return detail(workout);
    },

    async addSet(workoutId, workoutExerciseId, measurements = {}) {
      const workout = workoutById(workoutId);
      workoutExerciseById(workoutId, workoutExerciseId);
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
        ...EMPTY_SET_MEASUREMENTS,
        ...measurements,
        completedAt: null,
      });
      touch(workout);
      return detail(workout);
    },

    async updateSet(workoutId, setId, measurements) {
      const workout = workoutById(workoutId);
      const set = setById(workoutId, setId);
      Object.assign(set, measurements);
      set.updatedAt = isoNow();
      touch(workout);
      return detail(workout);
    },

    async removeSet(workoutId, setId) {
      const workout = workoutById(workoutId);
      const set = setById(workoutId, setId);
      const at = isoNow();
      set.deletedAt = at;
      set.updatedAt = at;
      orderedByPosition(
        store.sets.filter(
          (row) => row.workoutExerciseId === set.workoutExerciseId,
        ),
      ).forEach((sibling, position) => {
        sibling.position = position;
        sibling.updatedAt = at;
      });
      touch(workout);
      return detail(workout);
    },

    async completeSet(workoutId, setId) {
      const workout = workoutById(workoutId);
      if (workout.status !== 'active')
        throw new WorkoutRepositoryError(
          'workout-not-active',
          'Only an active workout can complete sets.',
        );
      const set = setById(workoutId, setId);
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
      const completedAt = now();
      set.completedAt = completedAt.toISOString();
      set.updatedAt = set.completedAt;
      workout.restDurationSeconds = parent.restSeconds;
      workout.restEndsAt = restEndsAt(completedAt, parent.restSeconds);
      touch(workout);
      return detail(workout);
    },

    async uncompleteSet(workoutId, setId) {
      const workout = workoutById(workoutId);
      const set = setById(workoutId, setId);
      set.completedAt = null;
      set.updatedAt = isoNow();
      workout.restEndsAt = null;
      workout.restDurationSeconds = null;
      touch(workout);
      return detail(workout);
    },

    async skipRest(workoutId) {
      const workout = workoutById(workoutId);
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
      if (title !== undefined) workout.title = title;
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
      tombstoneWorkout(workoutById(workoutId));
    },

    async renameWorkout(workoutId, title) {
      const workout = workoutById(workoutId);
      workout.title = title;
      touch(workout);
      return detail(workout);
    },

    async previousHints(exerciseId, currentWorkoutId) {
      const details = store.workouts
        .filter((row) => row.deletedAt === null)
        .map((workout) => detail(workout));
      return previousHints(details, exerciseId, currentWorkoutId);
    },

    async getWeightUnit() {
      return store.weightUnit;
    },

    async setWeightUnit(unit) {
      store.weightUnit = unit;
    },
  };
}
