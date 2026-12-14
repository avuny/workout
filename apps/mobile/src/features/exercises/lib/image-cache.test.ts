import { describe, expect, it } from 'vitest';
import {
  cachedImageUri,
  planImageCacheEviction,
  type ExerciseImageCacheEntry,
} from './image-cache';

function entry(
  exerciseId: string,
  byteSize: number,
  lastAccessedAt: string,
): ExerciseImageCacheEntry {
  return {
    exerciseId,
    assetUrl: `https://example.com/${exerciseId}.png`,
    localUri: `file:///cache/${exerciseId}.png`,
    byteSize,
    lastAccessedAt,
  };
}

describe('exercise image cache LRU policy', () => {
  it('evicts least-recently-accessed first until the incoming image fits', () => {
    const entries = [
      entry('newest', 40, '2026-12-12T09:00:00.000Z'),
      entry('oldest', 40, '2026-12-12T07:00:00.000Z'),
      entry('middle', 40, '2026-12-12T08:00:00.000Z'),
    ];
    const plan = planImageCacheEviction(
      entries,
      { exerciseId: 'incoming', byteSize: 40 },
      100,
    );
    expect(plan).toEqual({
      evictExerciseIds: ['oldest', 'middle'],
      cacheIncoming: true,
    });
  });

  it('does not evict when everything fits, and replaces the same exercise', () => {
    const entries = [entry('same', 90, '2026-12-12T07:00:00.000Z')];
    const plan = planImageCacheEviction(
      entries,
      { exerciseId: 'same', byteSize: 50 },
      100,
    );
    expect(plan).toEqual({ evictExerciseIds: [], cacheIncoming: true });
  });

  it('refuses to cache an image larger than the whole cap', () => {
    const plan = planImageCacheEviction(
      [],
      { exerciseId: 'huge', byteSize: 101 },
      100,
    );
    expect(plan).toEqual({ evictExerciseIds: [], cacheIncoming: false });
  });

  it('serves a cached file only while the catalog URL is unchanged', () => {
    const cached = entry('bench', 10, '2026-12-12T07:00:00.000Z');
    expect(cachedImageUri(cached, 'https://example.com/bench.png')).toBe(
      'file:///cache/bench.png',
    );
    expect(
      cachedImageUri(cached, 'https://example.com/bench-v2.png'),
    ).toBeNull();
    expect(cachedImageUri(cached, null)).toBeNull();
    expect(
      cachedImageUri(undefined, 'https://example.com/bench.png'),
    ).toBeNull();
  });
});
