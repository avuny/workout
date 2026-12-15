import type { Equipment, ExerciseType, LocalExercise, Muscle } from '../types';

/**
 * Slice 4 (#12) custom exercises. A custom exercise is a row in the
 * landed v4 `exercises` table with `is_custom = 1` and the owner's
 * user id (guest = null); there is no separate table or migration.
 * It behaves like a seeded exercise in lists, search, filters and
 * pickers, and catalog deltas never overwrite it.
 */
export interface CustomExerciseInput {
  name: string;
  equipment: Equipment | null;
  primaryMuscle: Muscle | null;
  secondaryMuscles: Muscle[];
  exerciseType: ExerciseType | null;
  /** Optional photo URL; null until image storage (R2) lands. */
  assetUrl?: string | null;
}

export type CustomExerciseError =
  | 'name-required'
  | 'equipment-required'
  | 'primary-muscle-required'
  | 'exercise-type-required';

export function validateCustomExercise(
  input: CustomExerciseInput,
): CustomExerciseError[] {
  const errors: CustomExerciseError[] = [];
  if (!input.name.trim()) errors.push('name-required');
  if (!input.equipment) errors.push('equipment-required');
  if (!input.primaryMuscle) errors.push('primary-muscle-required');
  if (!input.exerciseType) errors.push('exercise-type-required');
  return errors;
}

export function createCustomExercise(
  input: CustomExerciseInput,
  id: string,
  now: string,
  ownerUserId: string | null,
): LocalExercise {
  const errors = validateCustomExercise(input);
  if (errors.length) throw new Error(errors.join(','));
  return {
    id,
    name: input.name.trim(),
    equipment: input.equipment!,
    primaryMuscle: input.primaryMuscle!,
    secondaryMuscles: [...new Set(input.secondaryMuscles)].filter(
      (muscle) => muscle !== input.primaryMuscle,
    ),
    exerciseType: input.exerciseType!,
    assetUrl: input.assetUrl ?? null,
    isCustom: true,
    ownerUserId,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    catalogVersion: 0,
  };
}
