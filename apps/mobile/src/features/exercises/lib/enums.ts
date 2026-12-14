import {
  equipmentSchema,
  exerciseTypeSchema,
  muscleSchema,
} from '@avuny/workout-contracts';

export type Equipment = typeof equipmentSchema._output;
export type Muscle = typeof muscleSchema._output;
export type ExerciseType = typeof exerciseTypeSchema._output;

/** Filter option values come from contracts, never restated locally. */
export const EQUIPMENT_OPTIONS: readonly Equipment[] = equipmentSchema.options;
export const MUSCLE_OPTIONS: readonly Muscle[] = muscleSchema.options;
export const EXERCISE_TYPE_OPTIONS: readonly ExerciseType[] =
  exerciseTypeSchema.options;

/** Display label for a contract enum value, e.g. `resistance-band` -> `Resistance band`. */
export function enumLabel(value: string): string {
  const words = value.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
