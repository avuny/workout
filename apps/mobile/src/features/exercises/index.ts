/**
 * Exercises feature module (books apps/web/src/features pattern):
 * lib/ pure local logic (seed, list semantics, catalog delta planning,
 * image-cache policy, repository interface), components/ pure views,
 * screens/ container, types.ts re-exports contract types.
 * Routes in app/ stay thin re-exports; import the feature from here.
 */
export { default as ExercisesScreen } from './screens/exercises-screen';
export { CATALOG_SEED, CATALOG_SEED_VERSION } from './lib/catalog-seed';
export {
  applyCatalogDelta,
  planCatalogDelta,
  planCatalogSeed,
} from './lib/catalog-delta';
export { filterExercises } from './lib/exercise-list';
export {
  createSeedExerciseRepository,
  type ExerciseRepository,
} from './lib/repository';
export type { Exercise, ExerciseListMode, LocalExercise } from './types';
