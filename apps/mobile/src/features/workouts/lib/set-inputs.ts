import type { ExerciseType, SetMeasurements } from '../types';

export type SetField = keyof SetMeasurements;

/**
 * Which measurement inputs a set shows and requires, keyed by the
 * exercise row's contract `exerciseType`. This is the single place
 * Slice 5 maps exercise types to set inputs.
 */
export const SET_FIELDS_BY_EXERCISE_TYPE: Readonly<
  Record<ExerciseType, readonly SetField[]>
> = {
  'weight-reps': ['weightKg', 'reps'],
  'bodyweight-reps': ['reps'],
  'weighted-bodyweight': ['weightKg', 'reps'],
  'assisted-bodyweight': ['weightKg', 'reps'],
  duration: ['durationSeconds'],
  'duration-weight': ['durationSeconds', 'weightKg'],
  'distance-duration': ['distanceMeters', 'durationSeconds'],
  'weight-distance': ['weightKg', 'distanceMeters'],
};

export function setFieldsForExerciseType(
  exerciseType: ExerciseType,
): readonly SetField[] {
  return SET_FIELDS_BY_EXERCISE_TYPE[exerciseType];
}

export interface SetFieldError {
  field: SetField;
  code: 'required' | 'invalid';
}

function isValidValue(field: SetField, value: number): boolean {
  if (!Number.isFinite(value)) return false;
  if (field === 'reps') return Number.isInteger(value) && value > 0;
  if (field === 'durationSeconds') return Number.isInteger(value) && value >= 0;
  return value >= 0;
}

const ALL_SET_FIELDS: readonly SetField[] = [
  'weightKg',
  'reps',
  'durationSeconds',
  'distanceMeters',
];

/**
 * Validates set measurements for an exercise type. Incomplete sets may
 * carry partial or null values, but any value present must be valid,
 * and a value in a field outside the exercise type's matrix (for
 * example `distanceMeters` on a weight-reps set) is invalid, never
 * silently stored. A set being completed must carry every field its
 * exercise type needs.
 */
export function validateSetMeasurements(
  exerciseType: ExerciseType,
  measurements: SetMeasurements,
  options: { completed: boolean },
): SetFieldError[] {
  const errors: SetFieldError[] = [];
  const allowed = setFieldsForExerciseType(exerciseType);
  for (const field of ALL_SET_FIELDS) {
    if (!allowed.includes(field) && measurements[field] !== null)
      errors.push({ field, code: 'invalid' });
  }
  for (const field of allowed) {
    const value = measurements[field];
    if (value === null) {
      if (options.completed) errors.push({ field, code: 'required' });
    } else if (!isValidValue(field, value)) {
      errors.push({ field, code: 'invalid' });
    }
  }
  return errors;
}

export function canCompleteSet(
  exerciseType: ExerciseType,
  measurements: SetMeasurements,
): boolean {
  return (
    validateSetMeasurements(exerciseType, measurements, { completed: true })
      .length === 0
  );
}

export const EMPTY_SET_MEASUREMENTS: SetMeasurements = {
  weightKg: null,
  reps: null,
  durationSeconds: null,
  distanceMeters: null,
};
