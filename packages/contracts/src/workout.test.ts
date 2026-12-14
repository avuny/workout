import { describe, expect, it } from 'vitest';
import {
  workoutExerciseSchema,
  workoutSchema,
  workoutSetSchema,
} from './workout';

const sync = {
  id: '00000000-0000-4000-8000-000000000001',
  createdAt: '2026-12-14T08:00:00.000Z',
  updatedAt: '2026-12-14T08:00:00.000Z',
  deletedAt: null,
};

describe('workout contracts', () => {
  it('accepts an active guest workout started from a template', () => {
    const workout = workoutSchema.parse({
      ...sync,
      ownerUserId: null,
      sourceTemplateId: '00000000-0000-4000-8000-000000000002',
      title: null,
      notes: null,
      status: 'active',
      startedAt: '2026-12-14T08:00:00.000Z',
      finishedAt: null,
      restEndsAt: null,
      restDurationSeconds: null,
    });
    expect(workout.status).toBe('active');
    expect(workout.sourceTemplateId).not.toBeNull();
  });

  it('rejects an unknown status and a non-uuid owner', () => {
    expect(() =>
      workoutSchema.parse({
        ...sync,
        ownerUserId: 'user-1',
        sourceTemplateId: null,
        title: null,
        notes: null,
        status: 'discarded',
        startedAt: '2026-12-14T08:00:00.000Z',
        finishedAt: null,
        restEndsAt: null,
        restDurationSeconds: null,
      }),
    ).toThrow();
  });

  it('accepts a workout exercise with positive rest', () => {
    const entry = workoutExerciseSchema.parse({
      ...sync,
      workoutId: '00000000-0000-4000-8000-000000000003',
      exerciseId: '00000000-0000-4000-8000-000000000004',
      position: 0,
      restSeconds: 120,
      notes: null,
    });
    expect(entry.restSeconds).toBe(120);
  });

  it('rejects non-positive rest and negative position', () => {
    expect(() =>
      workoutExerciseSchema.parse({
        ...sync,
        workoutId: '00000000-0000-4000-8000-000000000003',
        exerciseId: '00000000-0000-4000-8000-000000000004',
        position: -1,
        restSeconds: 0,
        notes: null,
      }),
    ).toThrow();
  });

  it('accepts a completed set and rejects invalid measurements', () => {
    const set = workoutSetSchema.parse({
      ...sync,
      workoutExerciseId: '00000000-0000-4000-8000-000000000005',
      position: 0,
      weightKg: 60,
      reps: 8,
      durationSeconds: null,
      distanceMeters: null,
      completedAt: '2026-12-14T08:05:00.000Z',
    });
    expect(set.reps).toBe(8);
    expect(() => workoutSetSchema.parse({ ...set, reps: 0 })).toThrow();
    expect(() => workoutSetSchema.parse({ ...set, weightKg: -1 })).toThrow();
  });
});
