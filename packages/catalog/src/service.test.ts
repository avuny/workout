import { describe, expect, it } from 'vitest';
import { InMemoryCatalogRepository } from './repository';
import { CATALOG_SEED, CATALOG_SEED_VERSION } from './seed';
import { CatalogServiceError, createCatalogService } from './service';

function service() {
  let n = 100;
  return createCatalogService({
    repository: new InMemoryCatalogRepository(CATALOG_SEED, CATALOG_SEED_VERSION),
    now: () => new Date('2026-12-14T00:00:00.000Z'),
    newId: () => `01900000-0000-4000-8000-${String(n++).padStart(12, '0')}`,
  });
}

describe('catalog seed + delta', () => {
  it('seed v1 has 28 catalog rows with deterministic IDs', () => {
    expect(CATALOG_SEED).toHaveLength(28);
    expect(CATALOG_SEED[0]?.id).toBe('01900000-0000-4000-8000-000000000001');
    expect(CATALOG_SEED.every((r) => !r.isCustom && r.ownerUserId === null)).toBe(true);
  });
  it('delta since 0 is the full catalog; since current version is empty', async () => {
    const s = service();
    const full = await s.deltaSince(0);
    expect(full.version).toBe(1);
    expect(full.upserts).toHaveLength(28);
    const none = await s.deltaSince(1);
    expect(none.upserts).toEqual([]);
    expect(none.deletedIds).toEqual([]);
  });
  it('admin edit then delete arrive as a delta; custom data is not involved', async () => {
    const s = service();
    const edited = await s.updateExercise(CATALOG_SEED[0]!.id, { name: 'Bench Press (edited)' });
    expect(edited.catalogVersion).toBe(2);
    await s.deleteExercise(CATALOG_SEED[1]!.id);
    const delta = await s.deltaSince(1);
    expect(delta.version).toBe(3);
    expect(delta.upserts.map((r) => r.name)).toEqual(['Bench Press (edited)']);
    expect(delta.deletedIds).toEqual([CATALOG_SEED[1]!.id]);
  });
  it('create validates and unknown ids 404', async () => {
    const s = service();
    const created = await s.createExercise({
      name: 'Cable Fly',
      equipment: 'machine',
      primaryMuscle: 'chest',
      exerciseType: 'weight-reps',
    });
    expect(created.catalogVersion).toBe(2);
    await expect(s.updateExercise(created.id, {})).rejects.toBeInstanceOf(CatalogServiceError);
    await expect(
      s.deleteExercise('01900000-0000-4000-8000-000000009999'),
    ).rejects.toMatchObject({ code: 'EXERCISE_NOT_FOUND', status: 404 });
  });
});
