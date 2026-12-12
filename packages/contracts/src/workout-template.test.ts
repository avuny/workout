import { describe, expect, it } from 'vitest';
import {
  workoutTemplateExerciseSchema,
  workoutTemplateSchema,
  workoutTemplateSetSchema,
} from './workout-template';
import { limitSchema } from './entitlements';

const sync = {
  id: '00000000-0000-4000-8000-000000000001',
  createdAt: '2026-12-12T00:00:00.000Z',
  updatedAt: '2026-12-12T00:00:00.000Z',
  deletedAt: null,
};

describe('workout template contract', () => {
  it('accepts a template, its exercise and a target set', () => {
    expect(
      workoutTemplateSchema.parse({
        ...sync,
        ownerUserId: null,
        isExample: true,
        title: 'Push day',
        notes: null,
      }).isExample,
    ).toBe(true);
    expect(
      workoutTemplateExerciseSchema.parse({
        ...sync,
        templateId: sync.id,
        exerciseId: sync.id,
        position: 0,
        notes: null,
      }).restSeconds,
    ).toBe(120);
    expect(
      workoutTemplateSetSchema.parse({
        ...sync,
        templateExerciseId: sync.id,
        position: 0,
        weightKg: 60,
        reps: 8,
        durationSeconds: null,
        distanceMeters: null,
      }).reps,
    ).toBe(8);
  });

  it('rejects an empty title and negative targets', () => {
    expect(() =>
      workoutTemplateSchema.parse({
        ...sync,
        ownerUserId: null,
        isExample: false,
        title: '',
        notes: null,
      }),
    ).toThrow();
    expect(() =>
      workoutTemplateSetSchema.parse({
        ...sync,
        templateExerciseId: sync.id,
        position: 0,
        weightKg: -1,
        reps: null,
        durationSeconds: null,
        distanceMeters: null,
      }),
    ).toThrow();
  });

  it('names the entitlement limit max-templates', () => {
    expect(limitSchema.parse('max-templates')).toBe('max-templates');
    expect(() => limitSchema.parse('max-' + 'routines')).toThrow();
  });
});
