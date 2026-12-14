import type {
  AdminCatalogExercisesResponse,
  CatalogExercise,
  CreateCatalogExerciseRequest,
  UpdateCatalogExerciseRequest,
} from '@avuny/workout-contracts';

/**
 * Everything the exercise-catalog admin screen needs. The HTTP adapter in
 * `src/api/admin-client.ts` implements this against apps/platform-server;
 * catalog writes version the catalog and reach mobile as deltas, and never
 * touch custom exercises (server enforces).
 */
export interface CatalogAdminApi {
  list(): Promise<AdminCatalogExercisesResponse>;
  create(input: CreateCatalogExerciseRequest): Promise<CatalogExercise>;
  update(id: string, input: UpdateCatalogExerciseRequest): Promise<CatalogExercise>;
  remove(id: string): Promise<CatalogExercise>;
}

/** Error carrying a contracts error code plus a message already fit to show. */
export class CatalogAdminError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
