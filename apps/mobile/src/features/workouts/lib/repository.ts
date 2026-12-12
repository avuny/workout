import type {
  Exercise,
  SetMeasurements,
  WeightUnit,
  WorkoutDetail,
} from '../types';

/**
 * Exercise rows for the picker. The container reads through this
 * interface only, so Slice 3's exercises module public surface can
 * supply it once integrated without touching workout screens.
 * Picker rows exclude tombstones and include custom exercises.
 */
export interface ExercisePickerSource {
  listPickerExercises(): Promise<Exercise[]>;
}

/** One exercise, with its planned sets, in a routine-started workout. */
export interface StartWorkoutExercise {
  exerciseId: string;
  restSeconds?: number;
  notes?: string | null;
  sets?: readonly Partial<SetMeasurements>[];
}

export interface StartWorkoutOptions {
  sourceRoutineId?: string | null;
  title?: string | null;
  notes?: string | null;
  /**
   * Exercises copied from a routine, created atomically with the
   * workout in one local transaction. Planned set values prefill the
   * workout set measurement fields with `completedAt: null`.
   */
  exercises?: readonly StartWorkoutExercise[];
}

/**
 * Local workout data access. Every method writes locally and returns
 * the full detail so screens render from persisted state, never from
 * optimistic copies. The SQLite implementation lands with the mobile
 * DB migration version allocated on issue #18; screens and logic read
 * through this interface only, so that swap touches no screen code.
 *
 * Invariants every implementation keeps:
 * - one active workout at a time, restored after relaunch;
 * - every change persists immediately, with parent `updated_at` bumps;
 * - deletes and discards are tombstones, never hard deletes;
 * - elapsed and rest time derive from persisted timestamps.
 */
export interface WorkoutRepository {
  getActiveWorkout(): Promise<WorkoutDetail | null>;
  startWorkout(
    ownerUserId: string | null,
    options?: StartWorkoutOptions,
  ): Promise<WorkoutDetail>;
  getWorkout(workoutId: string): Promise<WorkoutDetail | null>;
  listHistory(): Promise<WorkoutDetail[]>;
  addExercise(
    workoutId: string,
    exerciseId: string,
    options?: { restSeconds?: number; notes?: string | null },
  ): Promise<WorkoutDetail>;
  removeExercise(
    workoutId: string,
    workoutExerciseId: string,
  ): Promise<WorkoutDetail>;
  moveExercise(
    workoutId: string,
    workoutExerciseId: string,
    toIndex: number,
  ): Promise<WorkoutDetail>;
  addSet(
    workoutId: string,
    workoutExerciseId: string,
    measurements?: Partial<SetMeasurements>,
  ): Promise<WorkoutDetail>;
  updateSet(
    workoutId: string,
    setId: string,
    measurements: Partial<SetMeasurements>,
  ): Promise<WorkoutDetail>;
  removeSet(workoutId: string, setId: string): Promise<WorkoutDetail>;
  completeSet(workoutId: string, setId: string): Promise<WorkoutDetail>;
  uncompleteSet(workoutId: string, setId: string): Promise<WorkoutDetail>;
  skipRest(workoutId: string): Promise<WorkoutDetail>;
  finishWorkout(
    workoutId: string,
    title?: string | null,
  ): Promise<WorkoutDetail>;
  discardWorkout(workoutId: string): Promise<void>;
  deleteHistoryWorkout(workoutId: string): Promise<void>;
  renameWorkout(
    workoutId: string,
    title: string | null,
  ): Promise<WorkoutDetail>;
  previousHints(
    exerciseId: string,
    currentWorkoutId: string,
  ): Promise<SetMeasurements[]>;
  getWeightUnit(): Promise<WeightUnit>;
  setWeightUnit(unit: WeightUnit): Promise<void>;
}

export class WorkoutRepositoryError extends Error {
  constructor(
    readonly code:
      | 'active-workout-exists'
      | 'workout-not-found'
      | 'exercise-not-found'
      | 'set-not-found'
      | 'set-incomplete'
      | 'workout-not-active',
    message: string,
  ) {
    super(message);
    this.name = 'WorkoutRepositoryError';
  }
}
