import { describe, expect, it } from 'vitest';
import { CATALOG_SEED } from './catalog-seed';
import { filterExercises } from './exercise-list';

const all = {
  query: '',
  equipment: null,
  muscle: null,
  mode: 'alphabetical',
} as const;

describe('filterExercises (offline list semantics)', () => {
  it('sorts alphabetically case-insensitively and excludes tombstones', () => {
    const rows = filterExercises(
      [
        { ...CATALOG_SEED[0]!, name: 'zebra press' },
        { ...CATALOG_SEED[1]!, name: 'Apple squat' },
        {
          ...CATALOG_SEED[2]!,
          name: 'Deleted lift',
          deletedAt: '2026-12-12T01:00:00.000Z',
        },
      ],
      all,
    );
    expect(rows.map((row) => row.name)).toEqual(['Apple squat', 'zebra press']);
  });

  it('searches by name substring case-insensitively', () => {
    const rows = filterExercises(CATALOG_SEED, { ...all, query: '  bench ' });
    expect(rows.map((row) => row.name)).toEqual(['Barbell Bench Press']);
  });

  it('filters by equipment exactly', () => {
    const rows = filterExercises(CATALOG_SEED, {
      ...all,
      equipment: 'kettlebell',
    });
    expect(rows.map((row) => row.name)).toEqual(['Kettlebell Swing']);
  });

  it('filters by muscle matching primary or secondary', () => {
    const rows = filterExercises(CATALOG_SEED, { ...all, muscle: 'triceps' });
    const names = rows.map((row) => row.name);
    expect(names).toContain('Dip');
    expect(names).toContain('Barbell Bench Press');
    expect(names).not.toContain('Barbell Squat');
  });

  it('recent mode puts viewed first by viewed_at desc, then unviewed by name', () => {
    const [first, second, third] = CATALOG_SEED;
    const rows = filterExercises(
      [first!, second!, third!],
      { ...all, mode: 'recent' },
      {
        [first!.id]: '2026-12-12T08:00:00.000Z',
        [third!.id]: '2026-12-12T09:00:00.000Z',
      },
    );
    expect(rows.map((row) => row.id)).toEqual([
      third!.id,
      first!.id,
      second!.id,
    ]);
  });

  it('includes custom exercises in the list', () => {
    const custom = {
      ...CATALOG_SEED[0]!,
      id: '01900000-0000-4000-8000-000000009999',
      name: 'My Custom Press',
      isCustom: true,
      ownerUserId: '01900000-0000-4000-8000-000000008888',
      catalogVersion: 0,
    };
    const rows = filterExercises([...CATALOG_SEED, custom], {
      ...all,
      query: 'custom',
    });
    expect(rows).toEqual([custom]);
  });
});
