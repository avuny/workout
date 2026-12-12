import { describe, expect, it } from 'vitest';
import {
  canCompleteSet,
  setFieldsForExerciseType,
  validateSetMeasurements,
} from './set-inputs';
import { EMPTY_SET_MEASUREMENTS } from './set-inputs';

describe('set inputs by exercise type', () => {
  it('maps all 8 contract exercise types to their inputs', () => {
    expect(setFieldsForExerciseType('weight-reps')).toEqual([
      'weightKg',
      'reps',
    ]);
    expect(setFieldsForExerciseType('bodyweight-reps')).toEqual(['reps']);
    expect(setFieldsForExerciseType('weighted-bodyweight')).toEqual([
      'weightKg',
      'reps',
    ]);
    expect(setFieldsForExerciseType('assisted-bodyweight')).toEqual([
      'weightKg',
      'reps',
    ]);
    expect(setFieldsForExerciseType('duration')).toEqual(['durationSeconds']);
    expect(setFieldsForExerciseType('duration-weight')).toEqual([
      'durationSeconds',
      'weightKg',
    ]);
    expect(setFieldsForExerciseType('distance-duration')).toEqual([
      'distanceMeters',
      'durationSeconds',
    ]);
    expect(setFieldsForExerciseType('weight-distance')).toEqual([
      'weightKg',
      'distanceMeters',
    ]);
  });

  it('allows partial values on an incomplete set', () => {
    expect(
      validateSetMeasurements(
        'weight-reps',
        { ...EMPTY_SET_MEASUREMENTS, weightKg: 60 },
        { completed: false },
      ),
    ).toEqual([]);
  });

  it('requires every field for the type before completion', () => {
    expect(
      validateSetMeasurements(
        'distance-duration',
        { ...EMPTY_SET_MEASUREMENTS, distanceMeters: 1000 },
        { completed: true },
      ),
    ).toEqual([{ field: 'durationSeconds', code: 'required' }]);
    expect(
      canCompleteSet('bodyweight-reps', {
        ...EMPTY_SET_MEASUREMENTS,
        reps: 12,
      }),
    ).toBe(true);
  });

  it('rejects values outside the exercise type matrix', () => {
    expect(
      validateSetMeasurements(
        'weight-reps',
        {
          ...EMPTY_SET_MEASUREMENTS,
          weightKg: 60,
          reps: 8,
          distanceMeters: 100,
        },
        { completed: true },
      ),
    ).toEqual([{ field: 'distanceMeters', code: 'invalid' }]);
  });

  it('rejects invalid values even on an incomplete set', () => {
    expect(
      validateSetMeasurements(
        'weight-reps',
        { ...EMPTY_SET_MEASUREMENTS, weightKg: -1, reps: 2.5 },
        { completed: false },
      ),
    ).toEqual([
      { field: 'weightKg', code: 'invalid' },
      { field: 'reps', code: 'invalid' },
    ]);
  });
});
