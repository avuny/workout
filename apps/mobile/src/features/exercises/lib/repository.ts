import type { LocalExercise } from '../types';
import { CATALOG_SEED } from './catalog-seed';
import type { ExerciseRecents } from './exercise-list';

/**
 * Local exercise data access. The screen reads through this interface
 * only, so the SQLite implementation can replace the interim seed
 * implementation without touching screens or list logic.
 *
 * Interim implementation below is seed-backed in memory because the
 * mobile DB migration version for the exercises tables is allocated
 * on issue #18 and has not been granted yet; writing the migration
 * before allocation would break the dependency guardrail. This is
 * not the acceptance-demo data path: the demo runs on the local DB.
 */
export interface ExerciseRepository {
  list(): Promise<LocalExercise[]>;
  recents(): Promise<ExerciseRecents>;
  recordView(exerciseId: string, viewedAt: string): Promise<void>;
  /** Cached image file URI for the exercise, or null for placeholder. */
  cachedImageUri(exercise: LocalExercise): Promise<string | null>;
}

export function createSeedExerciseRepository(
  seed: readonly LocalExercise[] = CATALOG_SEED,
): ExerciseRepository {
  const recents: Record<string, string> = {};
  return {
    async list() {
      return [...seed];
    },
    async recents() {
      return { ...recents };
    },
    async recordView(exerciseId, viewedAt) {
      recents[exerciseId] = viewedAt;
    },
    async cachedImageUri() {
      // No cached files until the image-cache table and filesystem
      // adapter land with the allocated migration; placeholder shows.
      return null;
    },
  };
}
