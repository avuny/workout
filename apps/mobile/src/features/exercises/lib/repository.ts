import type { LocalExercise } from '../types';
import { CATALOG_SEED } from './catalog-seed';
import type { ExerciseRecents } from './exercise-list';

/**
 * Local exercise data access. The screen reads through this interface
 * only, so the SQLite implementation can replace the interim seed
 * implementation without touching screens or list logic.
 *
 * Interim implementation below is seed-backed in memory. Migration
 * v4 was allocated to agent-019 on issue #18 (comment 7648615402)
 * and the SQLite store lives in lib/sqlite-repository.ts; the screen
 * swaps to it once PR #19 lands, because PR #19 touches the shared
 * mobile DB wiring and nobody edits its files until then. This seed
 * implementation is not the acceptance-demo data path: the demo runs
 * on the local DB.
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
      // No cached files in the interim seed store; the SQLite store
      // serves exercise_image_cache rows. Placeholder shows here.
      return null;
    },
  };
}
