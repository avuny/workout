import { describe, expect, it } from 'vitest';

import { workoutsAr, workoutsEn } from '@avuny/workout-contracts';

import { workoutErrorMessage } from './error-copy';
import { WorkoutRepositoryError } from './repository';

/**
 * The copy itself now lives in contracts (`#83`), so its en/ar key parity is
 * checked there, next to every other module's pair. What stays here is the
 * app-side mapping: a repository failure carries a stable code, and the code
 * must never surface as a raw English repository message in an Arabic locale.
 */
describe('workout error copy', () => {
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

  it('carries a string for every repository error code', () => {
    const codes = Object.keys(workoutsEn.errors).filter(
      (key) => key.includes('-') && key !== 'set-incomplete',
    );

    expect(codes.length).toBeGreaterThan(0);
    for (const code of codes) {
      expect(workoutsAr.errors[code as keyof typeof workoutsAr.errors]).toEqual(
        expect.any(String),
      );
    }
  });
});
