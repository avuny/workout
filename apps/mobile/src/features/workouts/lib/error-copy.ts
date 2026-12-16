import type { WorkoutErrorCopy } from '@avuny/workout-contracts';

import { WorkoutRepositoryError } from './repository';

export type { WorkoutErrorCopy };

/**
 * Localised container error mapping. The copy itself lives in contracts now
 * (`#83`); what stays here is the rule that repository failures carry stable
 * codes, so a raw English repository message never reaches an Arabic-locale
 * user (same rule agent-021 applied to template editor errors, PR #22).
 */
export function workoutErrorMessage(
  caught: unknown,
  copy: WorkoutErrorCopy,
): string {
  return caught instanceof WorkoutRepositoryError
    ? copy[caught.code]
    : copy.saveError;
}
