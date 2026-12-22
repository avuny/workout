/**
 * Workout templates feature module (books apps/web/src/features pattern):
 * lib/ pure local logic and repository interface, components/ pure
 * views, screens/ container, types.ts re-exports contract types.
 * Routes in app/ stay thin re-exports; import the feature from here.
 * Cross-feature access goes through this surface, src/db or
 * contracts, never deep imports into another module's internals.
 */
export { default as WorkoutTemplatesScreen } from './screens/templates-screen';
export { default as WorkoutTemplateEditorScreen } from './screens/template-editor-screen';
export { default as WorkoutTemplateFinishFlowScreen } from './screens/finish-flow-screen';
export { resolveWorkoutTemplateOwner } from './lib/owner';
export { startWorkoutFromTemplate, type StartWorkoutPort } from './lib/start';
export {
  finishFlowPrompt,
  workoutDetailToShape,
  type FinishFlowPrompt,
} from './lib/finish-flow';
export {
  cancelWorkoutTemplateEditor,
  saveWorkoutTemplateDraft,
  type SaveWorkoutTemplateDraftResult,
  type WorkoutTemplateEditorErrorCode,
} from './lib/editor';
export { default as WorkoutTemplateListView } from '../../../components/avuny/workout-templates/template-list-view';
export { default as WorkoutTemplateEditorView } from '../../../components/avuny/workout-templates/template-editor-view';
export {
  default as WorkoutTemplateUpdatePromptView,
  type WorkoutTemplateUpdatePromptCopy,
} from '../../../components/avuny/workout-templates/update-template-prompt-view';
export {
  default as WorkoutTemplateSaveAsTemplateView,
  type WorkoutTemplateSaveAsTemplateCopy,
} from '../../../components/avuny/workout-templates/save-as-template-view';
export {
  createSaveWorkoutAsTemplateAction,
  saveWorkoutAsTemplate,
  type SaveWorkoutAsTemplateErrorCode,
  type SaveWorkoutAsTemplateResult,
} from './lib/save-as-template';
export {
  resolveUpdateWorkoutTemplatePrompt,
  shouldPromptUpdateWorkoutTemplate,
  type UpdateWorkoutTemplatePromptOutcome,
} from './lib/update-prompt';
export {
  canCreateWorkoutTemplate,
  draftToWorkoutTemplate,
  isWorkoutTemplateDraftDirty,
  listWorkoutTemplates,
  moveItem,
  normalizeWorkoutTemplateDraft,
  workoutTemplateToDraft,
  workoutTemplateToStartedWorkout,
  workoutTemplateToStartWorkoutInput,
  type StartWorkoutFromTemplateInput,
  summarizeWorkoutTemplate,
  updateWorkoutTemplateFromWorkout,
  validateWorkoutTemplateDraft,
  workoutToWorkoutTemplate,
  DEFAULT_REST_SECONDS,
  TARGET_FIELDS,
} from './lib/template';
export {
  createInMemoryWorkoutTemplateRepository,
  type WorkoutTemplateRepository,
} from './lib/repository';
export { getLocalWorkoutTemplateRepository } from './lib/local-repository';
export {
  createSqliteWorkoutTemplateRepository,
  WORKOUT_TEMPLATES_MIGRATION_V6_SQL,
  type WorkoutTemplateDb,
} from './lib/sqlite-repository';
export type {
  Exercise,
  ExerciseType,
  WorkoutTemplate,
  WorkoutTemplateDraft,
  WorkoutTemplateExercise,
  WorkoutTemplateSet,
  WorkoutShape,
} from './types';
export { workoutTemplatesAr, workoutTemplatesEn } from '@avuny/workout-contracts';
