/**
 * Exercise image disk-cache policy (posted shape, issue #18).
 *
 * Images are fetched on demand, never bundled. Metadata lives in the
 * local exercise_image_cache table; this pure policy decides eviction
 * so it is testable without a filesystem. The filesystem adapter that
 * downloads and deletes files plugs in behind this plan.
 */
export interface ExerciseImageCacheEntry {
  exerciseId: string;
  assetUrl: string;
  localUri: string;
  byteSize: number;
  lastAccessedAt: string;
}

/** 50 MB cap for cached catalog images. */
export const EXERCISE_IMAGE_CACHE_CAP_BYTES = 50 * 1024 * 1024;

/**
 * Returns exercise IDs to evict, least-recently-accessed first, until
 * the remaining entries plus the incoming image fit the cap. The
 * incoming exercise itself is never evicted to make room for itself;
 * an image larger than the whole cap is not cached at all (empty plan
 * with `cacheIncoming: false`).
 */
export function planImageCacheEviction(
  entries: readonly ExerciseImageCacheEntry[],
  incoming: { exerciseId: string; byteSize: number },
  capBytes: number = EXERCISE_IMAGE_CACHE_CAP_BYTES,
): { evictExerciseIds: string[]; cacheIncoming: boolean } {
  if (incoming.byteSize > capBytes)
    return { evictExerciseIds: [], cacheIncoming: false };

  const others = entries
    .filter((entry) => entry.exerciseId !== incoming.exerciseId)
    .sort((a, b) => a.lastAccessedAt.localeCompare(b.lastAccessedAt));

  let total =
    others.reduce((sum, entry) => sum + entry.byteSize, 0) + incoming.byteSize;
  const evictExerciseIds: string[] = [];
  for (const entry of others) {
    if (total <= capBytes) break;
    evictExerciseIds.push(entry.exerciseId);
    total -= entry.byteSize;
  }
  return { evictExerciseIds, cacheIncoming: true };
}

/** A cached file is usable only while the catalog URL is unchanged. */
export function cachedImageUri(
  entry: ExerciseImageCacheEntry | undefined,
  assetUrl: string | null,
): string | null {
  if (!entry || !assetUrl) return null;
  return entry.assetUrl === assetUrl ? entry.localUri : null;
}
