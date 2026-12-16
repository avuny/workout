/**
 * Stable repository failure codes for the workout feature. They live in
 * contracts because the localised copy maps them one to one: a raw repository
 * message must never reach an Arabic-locale user, and the mapping cannot be
 * typed in a shared package while the codes stay in the app.
 */
export type WorkoutRepositoryErrorCode =
  | 'active-workout-exists'
  | 'workout-not-found'
  | 'exercise-not-found'
  | 'set-not-found'
  | 'set-incomplete'
  | 'set-invalid'
  | 'rest-invalid'
  | 'position-invalid'
  | 'workout-not-active'
  | 'workout-not-finished';
