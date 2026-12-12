/**
 * Routines feature module (books apps/web/src/features pattern):
 * lib/ pure local logic and repository interface, components/ pure
 * views, screens/ container, types.ts re-exports contract types.
 * Routes in app/ stay thin re-exports; import the feature from here.
 * Cross-feature access goes through this surface, src/db or
 * contracts, never deep imports into another module's internals.
 */
export { default as RoutinesScreen } from './screens/routines-screen';
export { default as RoutineListView } from './components/routine-list-view';
export { default as RoutineEditorView } from './components/routine-editor-view';
export {
  canCreateRoutine,
  draftToRoutine,
  isRoutineDraftDirty,
  listRoutines,
  moveItem,
  normalizeRoutineDraft,
  routineToDraft,
  routineToStartedWorkout,
  routineToStartWorkoutInput,
  type StartWorkoutFromRoutineInput,
  summarizeRoutine,
  updateRoutineFromWorkout,
  validateRoutineDraft,
  workoutToRoutine,
  DEFAULT_REST_SECONDS,
  TARGET_FIELDS,
} from './lib/routine';
export {
  createInMemoryRoutineRepository,
  type RoutineRepository,
} from './lib/repository';
export {
  createSqliteRoutineRepository,
  ROUTINES_MIGRATION_V6_SQL,
  type RoutineDb,
} from './lib/sqlite-repository';
export type {
  Exercise,
  ExerciseType,
  Routine,
  RoutineDraft,
  RoutineExercise,
  RoutineSet,
  WorkoutShape,
} from './types';
