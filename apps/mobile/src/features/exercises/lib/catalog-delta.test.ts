import { describe, expect, it } from 'vitest';
import type { LocalExercise } from '../types';
import {
  applyCatalogDelta,
  planCatalogDelta,
  planCatalogSeed,
} from './catalog-delta';
import { CATALOG_SEED, CATALOG_SEED_VERSION } from './catalog-seed';

const custom: LocalExercise = {
  ...CATALOG_SEED[0]!,
  id: '01900000-0000-4000-8000-000000009999',
  name: 'My Custom Press',
  isCustom: true,
  ownerUserId: '01900000-0000-4000-8000-000000008888',
  catalogVersion: 0,
};

describe('catalog delta planning', () => {
  it('applies admin edits and tombstones to catalog rows only', () => {
    const edited = {
      ...CATALOG_SEED[0]!,
      name: 'Barbell Bench Press (edited)',
      catalogVersion: 2,
    };
    const { rows, plan } = applyCatalogDelta(
      [...CATALOG_SEED, custom],
      {
        version: 2,
        sinceVersion: 1,
        upserts: [edited],
        deletedIds: [CATALOG_SEED[1]!.id],
      },
      '2026-12-12T10:00:00.000Z',
    );
    expect(plan.nextVersion).toBe(2);
    expect(rows.find((row) => row.id === edited.id)?.name).toBe(
      'Barbell Bench Press (edited)',
    );
    expect(rows.find((row) => row.id === CATALOG_SEED[1]!.id)?.deletedAt).toBe(
      '2026-12-12T10:00:00.000Z',
    );
    expect(rows.find((row) => row.id === custom.id)).toEqual(custom);
  });

  it('never overwrites or deletes a custom row, even on ID collision', () => {
    const hostileUpsert = {
      ...CATALOG_SEED[0]!,
      id: custom.id,
      name: 'Catalog overwrite attempt',
    };
    const plan = planCatalogDelta([custom], {
      version: 3,
      sinceVersion: 2,
      upserts: [hostileUpsert],
      deletedIds: [custom.id],
    });
    expect(plan.upserts).toEqual([]);
    expect(plan.deleteIds).toEqual([]);
    expect(plan.skippedCustomIds).toEqual([custom.id, custom.id]);
  });

  it('rejects non-catalog rows arriving in a delta', () => {
    const plan = planCatalogDelta([], {
      version: 2,
      sinceVersion: 1,
      upserts: [custom],
      deletedIds: [],
    });
    expect(plan.upserts).toEqual([]);
  });

  it('stale or duplicate delta is a no-op against current version', () => {
    const { rows, plan } = applyCatalogDelta(
      CATALOG_SEED,
      {
        version: 3,
        sinceVersion: 1,
        upserts: [{ ...CATALOG_SEED[0]!, name: 'Stale name' }],
        deletedIds: [CATALOG_SEED[0]!.id],
      },
      '2026-12-12T13:00:00.000Z',
      5,
    );
    expect(plan).toEqual({
      upserts: [],
      deleteIds: [],
      skippedCustomIds: [],
      nextVersion: 5,
    });
    expect(rows).toEqual([...CATALOG_SEED]);
  });

  it('never moves the local catalog version backwards', () => {
    const plan = planCatalogDelta([], {
      version: 1,
      sinceVersion: 5,
      upserts: [],
      deletedIds: [],
    });
    expect(plan.nextVersion).toBe(5);
  });
});

describe('catalog seed planning', () => {
  it('seeds on first launch, including when only custom rows exist', () => {
    expect(planCatalogSeed([], CATALOG_SEED)).toHaveLength(CATALOG_SEED.length);
    expect(planCatalogSeed([custom], CATALOG_SEED)).toHaveLength(
      CATALOG_SEED.length,
    );
    expect(CATALOG_SEED_VERSION).toBe(1);
  });

  it('does not reseed over an existing catalog', () => {
    expect(planCatalogSeed(CATALOG_SEED, CATALOG_SEED)).toEqual([]);
  });
});
