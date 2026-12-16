import type { WorkoutRepositoryErrorCode } from '../errors';

/**
 * Copy shapes for the workout feature. They live here rather than in the app's
 * view components because the copy itself is here: a shared package cannot
 * import its types back out of a React Native screen.
 */
export interface WorkoutCopy {
  title: string;
  loading: string;
  empty: string;
  start: string;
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
 * Localised container error copy: one string per repository failure code, plus
 * the container-level messages that have no code of their own.
 */
export interface WorkoutErrorCopy extends Record<WorkoutRepositoryErrorCode, string> {
  saveError: string;
  loadError: string;
  pickerLoadError: string;
  invalidWeight: string;
  invalidValue: string;
  settingSaveError: string;
  exerciseLimit: (limit: number) => string;
}
