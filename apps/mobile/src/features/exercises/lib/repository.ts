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
      // No cached files in the seed store; the SQLite store
      // serves exercise_image_cache rows. Placeholder shows here.
      return null;
    },
  };
}
