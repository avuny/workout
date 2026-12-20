import type { WorkoutRepositoryErrorCode } from '../errors';

/**
 * Copy shapes for the workout feature. They live with the copy rather than in
 * the app's view components: a shared package cannot import its types back out
 * of a React Native screen. Same move as the history module's `locales/copy.ts`.
 */
/**
 * The active session's metrics strip (#240): the three numbers the logging
 * spec's interaction rule says move on every completed set.
 */
export interface WorkoutStripCopy {
  duration: string;
  volume: string;
  sets: string;
}

export interface WorkoutCopy {
  title: string;
  loading: string;
  empty: string;
  start: string;
  /** The empty state's start action. Distinct from `start`, which #227
   *  removed as an orphan heading; this one starts a session. */
  startEmpty: string;
  addExercise: string;
  addSet: string;
  remove: string;
  moveUp: string;
  moveDown: string;
  complete: string;
  completed: string;
  finish: string;
  discard: string;
  discardConfirm: string;
  discardYes: string;
  discardNo: string;
  rest: string;
  skipRest: string;
  previous: string;
  weightKg: string;
  weightLb: string;
  reps: string;
  durationSeconds: string;
  distanceMeters: string;
  strip: WorkoutStripCopy;
}

export interface ExercisePickerCopy {
  title: string;
  searchPlaceholder: string;
  loading: string;
  empty: string;
  custom: string;
  close: string;
}

export interface MinimizedWorkoutBarCopy {
  inProgress: string;
  rest: string;
}

/**
 * Localised container error copy. Repository failures carry stable codes; the
 * mapping is typed against `WorkoutRepositoryErrorCode` so a new code cannot
 * ship without an Arabic string.
 */
export interface WorkoutErrorCopy extends Record<
  WorkoutRepositoryErrorCode,
  string
> {
  saveError: string;
  loadError: string;
  pickerLoadError: string;
  invalidWeight: string;
  invalidValue: string;
  settingSaveError: string;
  exerciseLimit: (limit: number) => string;
}
