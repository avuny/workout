/**
 * Workouts feature module (books apps/web/src/features pattern):
 * lib/ pure local logic and the repository interface, components/
 * pure views, screens/ container, types.ts re-exports contract types.
 * Routes in app/ stay thin re-exports; import the feature from here.
 * Cross-feature access goes through this surface, `src/db`, or
 * contracts, never deep imports into this module's internals.
 */
export { default as WorkoutScreen } from './screens/workout-screen';
export { workoutsAr, workoutsEn } from '@avuny/workout-contracts';
export { workoutErrorMessage, type WorkoutErrorCopy } from './lib/error-copy';
export { createSingleFlight } from './lib/in-flight';
export { MinimizedWorkoutBarContainer } from './screens/minimized-workout-bar-container';
export { useOwnerUserId } from './hooks/use-owner-user-id';
export { getLocalWorkoutRepository } from './lib/local-repository';
export { ExercisePickerView } from '../../../components/avuny/workouts/exercise-picker-view';
export { MinimizedWorkoutBar } from '../../../components/avuny/workouts/minimized-workout-bar';
export { WorkoutView } from '../../../components/avuny/workouts/workout-view';
export {
  createInMemoryWorkoutRepository,
  type InMemoryWorkoutStore,
} from './lib/in-memory-repository';
export {
  createSqliteWorkoutRepository,
  WORKOUTS_MIGRATION_V5_SQL,
  WORKOUTS_MIGRATION_VERSION,
  type SqliteWorkoutRepository,
  type WorkoutsSqliteDb,
} from './lib/sqlite-repository';
export {
  WorkoutRepositoryError,
  type WorkoutRepositoryErrorCode,
  type ExercisePickerSource,
  type StartWorkoutExercise,
  type StartWorkoutOptions,
  type WorkoutRepository,
} from './lib/repository';
export {
  canCompleteSet,
  setFieldsForExerciseType,
  validateSetMeasurements,
  type SetField,
} from './lib/set-inputs';
export {
  DEFAULT_REST_SECONDS,
  elapsedSeconds,
  isRestActive,
  restRemainingSeconds,
} from './lib/timing';
export {
  displayWeight,
  formatDistance,
  formatDuration,
  formatWeight,
  parseWeightInput,
} from './lib/units';
export {
  canAddExercise,
  historyEntries,
  moveToPosition,
  orderedByPosition,
  previousHints,
  summarizeWorkout,
  workoutTitle,
  type HistoryEntry,
} from './lib/workout-logic';
export type {
  Entitlements,
  Exercise,
  ExerciseType,
  SetMeasurements,
  WeightUnit,
  Workout,
  WorkoutDetail,
  WorkoutExercise,
  WorkoutExerciseDetail,
  WorkoutSet,
  WorkoutStatus,
  WorkoutSummary,
} from './types';
