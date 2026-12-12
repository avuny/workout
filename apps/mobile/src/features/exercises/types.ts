import type { Exercise } from '@avuny/workout-contracts';

/**
 * Feature types re-export contract types (books web pattern).
 * Request/response shapes are never redefined here; the catalog delta
 * contract lands in packages/contracts once the shared edit named on
 * issue #18 is unblocked, and lib/catalog-delta.ts will import it then.
 */
export type { Exercise };
export type { Equipment, ExerciseType, Muscle } from './lib/enums';

/** An exercise row as stored in the local DB (posted shape, issue #18). */
export interface LocalExercise extends Exercise {
  /** Catalog version that last changed this row; 0 for custom rows. */
  catalogVersion: number;
}

export type ExerciseListMode = 'alphabetical' | 'recent';
