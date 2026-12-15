import { describe, expect, it } from 'vitest';
import {
  createCustomExercise,
  validateCustomExercise,
  type CustomExerciseInput,
} from './custom-exercise';

const valid: CustomExerciseInput = {
  name: 'Sled Push',
  equipment: 'other',
  primaryMuscle: 'quadriceps',
  secondaryMuscles: ['glutes', 'quadriceps', 'glutes'],
  exerciseType: 'weight-distance',
};

describe('custom exercises (#12)', () => {
  it('rejects an invalid form, naming every missing required field', () => {
    expect(
      validateCustomExercise({
        name: '  ',
        equipment: null,
        primaryMuscle: null,
        secondaryMuscles: [],
        exerciseType: null,
      }),
    ).toEqual([
      'name-required',
      'equipment-required',
      'primary-muscle-required',
      'exercise-type-required',
    ]);
    expect(() =>
      createCustomExercise(
        { ...valid, name: '' },
        'id-1',
        '2026-12-15T00:00:00Z',
        null,
      ),
    ).toThrow('name-required');
  });

  it('creates a sync-ready custom row in the landed exercise shape', () => {
    const exercise = createCustomExercise(
      valid,
      'id-1',
      '2026-12-15T00:00:00Z',
      'user-1',
    );
    expect(exercise).toMatchObject({
      id: 'id-1',
      name: 'Sled Push',
      equipment: 'other',
      primaryMuscle: 'quadriceps',
      // Deduped, and the primary muscle is not repeated as secondary.
      secondaryMuscles: ['glutes'],
      exerciseType: 'weight-distance',
      assetUrl: null,
      isCustom: true,
      ownerUserId: 'user-1',
      deletedAt: null,
      catalogVersion: 0,
    });
  });
});
