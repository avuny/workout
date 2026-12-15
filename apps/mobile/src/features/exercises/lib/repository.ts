import type { LocalExercise } from '../types';
import { CATALOG_SEED } from './catalog-seed';
import type { ExerciseRecents } from './exercise-list';

/**
 * Local exercise data access. The screen reads through this interface
 * only. The default implementation is the SQLite catalog store
 * (lib/sqlite-repository.ts via lib/local-repository.ts) on migration
 * v4, allocated to agent-019 on issue #18 (comment 7648615402) and
 * wired under the C-for-wiring grant (comment 7670264506).
 *
 * The seed-backed in-memory implementation below remains for tests
 * and previews only; it is not the acceptance-demo data path: the
 * demo runs on the local DB.
 */
export interface ExerciseRepository {
  /**
   * Catalog rows plus the given owner's custom rows (guest = null
   * owner). Another owner's custom rows never list on a shared
   * device (agent-021 PR #31 review finding 2).
   */
  list(ownerUserId: string | null): Promise<LocalExercise[]>;
  /** Recents for rows visible to the owner (same scoping as list). */
  recents(ownerUserId: string | null): Promise<ExerciseRecents>;
  recordView(exerciseId: string, viewedAt: string): Promise<void>;
  /**
   * Persists a custom exercise (#12) in the local DB. The row is
   * owner-scoped by its ownerUserId (guest = null) and lists/searches
   * alongside catalog rows for that owner only.
   */
  createCustom(exercise: LocalExercise): Promise<void>;
  /**
   * Cached image file URI for the exercise, or null for placeholder.
   * A hit stamps last-accessed at `accessedAt` so eviction is truly
   * least-recently-used, not download order.
   */
  cachedImageUri(
    exercise: LocalExercise,
    accessedAt?: string,
  ): Promise<string | null>;
}

/** Catalog rows are device-global; custom rows belong to their owner. */
export function isVisibleToOwner(
  exercise: LocalExercise,
  ownerUserId: string | null,
): boolean {
  return !exercise.isCustom || exercise.ownerUserId === ownerUserId;
}

export function createSeedExerciseRepository(
  seed: readonly LocalExercise[] = CATALOG_SEED,
): ExerciseRepository {
  const recents: Record<string, string> = {};
  const rows: LocalExercise[] = [...seed];
  return {
    async list(ownerUserId) {
      return rows.filter((row) => isVisibleToOwner(row, ownerUserId));
    },
    async createCustom(exercise) {
      if (!exercise.isCustom) throw new Error('not-custom');
      if (rows.some((row) => row.id === exercise.id))
        throw new Error('duplicate-id');
      rows.push(exercise);
    },
    async recents(ownerUserId) {
      const visible = new Set(
        rows
          .filter((row) => isVisibleToOwner(row, ownerUserId))
          .map((row) => row.id),
      );
      return Object.fromEntries(
        Object.entries(recents).filter(([id]) => visible.has(id)),
      );
    },
    async recordView(exerciseId, viewedAt) {
      recents[exerciseId] = viewedAt;
    },
    async cachedImageUri() {
      // No cached files in the seed store; the SQLite store
      // serves exercise_image_cache rows. Placeholder shows here.
      return null;
    },
  };
}
