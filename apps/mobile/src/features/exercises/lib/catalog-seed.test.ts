import { exerciseSchema } from '@avuny/workout-contracts';
import { describe, expect, it } from 'vitest';
import { CATALOG_SEED, CATALOG_SEED_VERSION } from './catalog-seed';

describe('bundled catalog seed', () => {
  it('every seeded row validates against the contract exercise schema', () => {
    for (const row of CATALOG_SEED) {
      const { catalogVersion, ...exercise } = row;
      expect(catalogVersion).toBe(CATALOG_SEED_VERSION);
      expect(exerciseSchema.parse(exercise)).toEqual(exercise);
    }
  });

  it('IDs and names are unique, rows are catalog-owned, images are not bundled', () => {
    expect(new Set(CATALOG_SEED.map((row) => row.id)).size).toBe(
      CATALOG_SEED.length,
    );
    expect(new Set(CATALOG_SEED.map((row) => row.name)).size).toBe(
      CATALOG_SEED.length,
    );
    for (const row of CATALOG_SEED) {
      expect(row.isCustom).toBe(false);
      expect(row.ownerUserId).toBeNull();
      expect(row.assetUrl).toBeNull();
      expect(row.deletedAt).toBeNull();
    }
  });

  it('covers every exercise type so Slice 5 set inputs have a seeded example', () => {
    const types = new Set(CATALOG_SEED.map((row) => row.exerciseType));
    expect(types.size).toBe(8);
  });
});
