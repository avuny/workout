import {
  WorkoutRepositoryError,
  type WorkoutRepositoryErrorCode,
} from './repository';

/**
 * Localised container error copy. Repository failures carry stable
 * codes; containers map them through this copy so a raw English
 * repository message never reaches an Arabic-locale user (same rule
 * agent-021 applied to template editor errors, PR #22).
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

export function workoutErrorMessage(
  caught: unknown,
  copy: WorkoutErrorCopy,
): string {
  return caught instanceof WorkoutRepositoryError
    ? copy[caught.code]
    : copy.saveError;
}
