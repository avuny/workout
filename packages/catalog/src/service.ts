import {
  catalogDeltaQuerySchema,
  catalogErrorMessages,
  createCatalogExerciseRequestSchema,
  updateCatalogExerciseRequestSchema,
  type AdminCatalogExercisesResponse,
  type CatalogErrorCode,
  type CatalogExercise,
  type ExerciseCatalogDelta,
} from '@avuny/workout-contracts';
import type { CatalogRepository } from './repository';

/** Domain-tier catalog service (Slice 3, #11): rules live here, not in routes. */
export class CatalogServiceError extends Error {
  constructor(
    readonly code: CatalogErrorCode,
    readonly status: 400 | 404,
  ) {
    super(catalogErrorMessages[code].en);
  }
}

export interface CatalogService {
  /** Delta since the client's stored version; full catalog when sinceVersion is 0. */
  deltaSince(sinceVersion: unknown): Promise<ExerciseCatalogDelta>;
  listAdmin(): Promise<AdminCatalogExercisesResponse>;
  createExercise(input: unknown): Promise<CatalogExercise>;
  updateExercise(id: string, input: unknown): Promise<CatalogExercise>;
  deleteExercise(id: string): Promise<CatalogExercise>;
}

export function createCatalogService(deps: {
  repository: CatalogRepository;
  now?: () => Date;
  newId?: () => string;
}): CatalogService {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const stamp = (): string => now().toISOString();

  async function mutate(row: CatalogExercise): Promise<CatalogExercise> {
    const version = (await deps.repository.getVersion()) + 1;
    return deps.repository.put({ ...row, catalogVersion: version, updatedAt: stamp() }, version);
  }
  async function find(id: string): Promise<CatalogExercise> {
    const row = (await deps.repository.list()).find((r) => r.id === id && r.deletedAt === null);
    if (!row) throw new CatalogServiceError('EXERCISE_NOT_FOUND', 404);
    return row;
  }

  return {
    async deltaSince(sinceVersion) {
      const parsed = catalogDeltaQuerySchema.safeParse({ sinceVersion });
      if (!parsed.success) throw new CatalogServiceError('VALIDATION', 400);
      const since = parsed.data.sinceVersion;
      const version = await deps.repository.getVersion();
      const rows = await deps.repository.list();
      // A client ahead of the server (restored backup) gets an empty delta
      // at its own version rather than a regression.
      const effectiveSince = Math.min(since, version);
      return {
        version: Math.max(version, since),
        sinceVersion: since,
        upserts: rows.filter((r) => r.deletedAt === null && r.catalogVersion > effectiveSince),
        deletedIds: rows
          .filter((r) => r.deletedAt !== null && r.catalogVersion > effectiveSince)
          .map((r) => r.id),
      };
    },
    async listAdmin() {
      const rows = await deps.repository.list();
      return {
        version: await deps.repository.getVersion(),
        exercises: rows.filter((r) => r.deletedAt === null),
      };
    },
    async createExercise(input) {
      const parsed = createCatalogExerciseRequestSchema.safeParse(input);
      if (!parsed.success) throw new CatalogServiceError('VALIDATION', 400);
      const at = stamp();
      return mutate({
        ...parsed.data,
        id: newId(),
        isCustom: false,
        ownerUserId: null,
        catalogVersion: 0,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
      });
    },
    async updateExercise(id, input) {
      const parsed = updateCatalogExerciseRequestSchema.safeParse(input);
      if (!parsed.success) throw new CatalogServiceError('VALIDATION', 400);
      const row = await find(id);
      return mutate({ ...row, ...parsed.data });
    },
    async deleteExercise(id) {
      const row = await find(id);
      return mutate({ ...row, deletedAt: stamp() });
    },
  };
}
