import { describe, expect, it } from 'vitest';
import { WorkoutRepositoryError } from '../lib/repository';
import { workoutErrorMessage } from '../lib/error-copy';
import { workoutsAr } from './ar';
import { workoutsEn } from './en';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('workouts/history locales', () => {
  it('en and ar carry identical keys', () => {
    expect(keys(workoutsAr).sort()).toEqual(keys(workoutsEn).sort());
  });

  it('maps repository error codes to localised copy, never the raw message', () => {
    const error = new WorkoutRepositoryError(
      'set-incomplete',
      'Complete the set measurements first.',
    );
    expect(workoutErrorMessage(error, workoutsEn.errors)).toBe(
      workoutsEn.errors['set-incomplete'],
    );
    expect(workoutErrorMessage(error, workoutsAr.errors)).toBe(
      workoutsAr.errors['set-incomplete'],
    );
    expect(workoutsAr.errors['set-incomplete']).not.toBe(
      workoutsEn.errors['set-incomplete'],
    );
    expect(workoutErrorMessage(new Error('boom'), workoutsAr.errors)).toBe(
      workoutsAr.errors.saveError,
    );
  });
});
