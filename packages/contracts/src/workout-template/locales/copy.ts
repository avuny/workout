import type { SetMeasurements } from '../../workout';
import type {
  SaveWorkoutAsTemplateErrorCode,
  WorkoutTemplateEditorErrorCode,
} from '../errors';

/**
 * Copy shapes for the workout-template feature. They live with the copy rather
 * than in the app's view components: a shared package cannot import its types
 * back out of a React Native screen. Same move as history's and workouts'.
 */
export interface WorkoutTemplateListCopy {
  /** Workout tab section heading. */
  quickStart: string;
  myTemplates: string;
  exampleTemplates: string;
  loading: string;
  emptyTitle: string;
  emptyBody: string;
  examplesEmpty: string;
  create: string;
  start: string;
  edit: string;
  limitReached: string;
  loadError: string;
  startError: string;
  exerciseCount: (count: number) => string;
  setCount: (count: number) => string;
}

export interface WorkoutTemplateEditorCopy {
  titleLabel: string;
  notesLabel: string;
  save: string;
  cancel: string;
  addExercise: string;
  addSet: string;
  removeSet: string;
  removeExercise: string;
  moveUp: string;
  moveDown: string;
  restSeconds: (seconds: number) => string;
  targetSets: (count: number) => string;
  targetField: Record<keyof SetMeasurements, string>;
  emptyExercises: string;
  discardTitle: string;
  discardBody: string;
  keepEditing: string;
  discard: string;
  saveError: string;
  errors: Record<WorkoutTemplateEditorErrorCode, string>;
}

export interface WorkoutTemplateUpdatePromptCopy {
  title: (templateTitle: string) => string;
  body: string;
  /** Accept label; decline is the default action (spec R4/D1). */
  update: string;
  keep: string;
}

export interface WorkoutTemplateSaveAsTemplateCopy {
  title: string;
  body: string;
  save: string;
  dismiss: string;
  errors: Record<SaveWorkoutAsTemplateErrorCode, string>;
}
