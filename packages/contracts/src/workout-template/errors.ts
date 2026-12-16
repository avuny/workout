/**
 * Failure codes for the workout-template feature, in the order they are raised:
 * validation of the draft, then the editor's own refusals, then the
 * save-as-template path. They live in contracts for the same reason the workout
 * codes do: the localised copy maps them one to one.
 */
export type WorkoutTemplateValidationErrorCode =
  | 'title-required'
  | 'exercises-required'
  | 'rest-invalid'
  | 'unknown-exercise'
  | 'weight-invalid'
  | 'reps-invalid'
  | 'duration-invalid'
  | 'distance-invalid'
  | 'target-field-not-used';

export type WorkoutTemplateEditorErrorCode =
  | WorkoutTemplateValidationErrorCode
  | 'example-read-only'
  | 'template-limit'
  | 'owner-mismatch'
  | 'template-deleted';

export type SaveWorkoutAsTemplateErrorCode =
  | 'workout-not-finished'
  | 'workout-deleted'
  | 'owner-mismatch'
  | 'exercises-required'
  | 'template-limit';
