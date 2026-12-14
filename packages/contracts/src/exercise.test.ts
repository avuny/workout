import { describe, expect, it } from 'vitest';
import {
  catalogExerciseSchema,
  createCatalogExerciseRequestSchema,
  equipmentSchema,
  exerciseCatalogDeltaSchema,
  updateCatalogExerciseRequestSchema,
} from './exercise';

const catalogRow = {
  id: '01900000-0000-4000-8000-000000000001',
  createdAt: '2026-12-12T00:00:00.000Z',
  updatedAt: '2026-12-12T00:00:00.000Z',
  deletedAt: null,
  name: 'Barbell Bench Press',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: ['triceps'],
  exerciseType: 'weight-reps',
  assetUrl: null,
  isCustom: false,
  ownerUserId: null,
  catalogVersion: 1,
};

describe('exercise contracts', () => {
  it('accepts known equipment', () => {
    expect(equipmentSchema.parse('barbell')).toBe('barbell');
  });
  it('catalog rows are never custom or owned', () => {
    expect(catalogExerciseSchema.parse(catalogRow).name).toBe('Barbell Bench Press');
    expect(catalogExerciseSchema.safeParse({ ...catalogRow, isCustom: true }).success).toBe(false);
    expect(
      catalogExerciseSchema.safeParse({
        ...catalogRow,
        ownerUserId: '01900000-0000-4000-8000-000000000099',
      }).success,
    ).toBe(false);
  });
  it('delta carries version, upserts and tombstones', () => {
    const delta = exerciseCatalogDeltaSchema.parse({
      version: 2,
      sinceVersion: 1,
      upserts: [catalogRow],
      deletedIds: ['01900000-0000-4000-8000-000000000002'],
    });
    expect(delta.version).toBe(2);
  });
  it('admin create defaults assetUrl/secondaryMuscles; empty update rejected', () => {
    const created = createCatalogExerciseRequestSchema.parse({
      name: 'Squat',
      equipment: 'barbell',
      primaryMuscle: 'quadriceps',
      exerciseType: 'weight-reps',
    });
    expect(created.assetUrl).toBeNull();
    expect(created.secondaryMuscles).toEqual([]);
    expect(updateCatalogExerciseRequestSchema.safeParse({}).success).toBe(false);
  });
});
