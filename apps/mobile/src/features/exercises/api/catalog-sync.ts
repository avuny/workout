import { exerciseCatalogDeltaSchema } from '@avuny/workout-contracts';
import { getExerciseCatalogDelta } from '../../../api/generated';
import type { MutatorOptions } from '../../../api/mutator';
import type { CatalogDeltaPlan } from '../lib/catalog-delta';
import type { SqliteExerciseRepository } from '../lib/sqlite-repository';

/**
 * Background catalog delta fetch (Slice 3, #11). Only this api/ module
 * imports the generated client (books pattern); the response is
 * validated against the contracts schema before it can reach the
 * local DB. Local DB stays source of truth: this never blocks a
 * screen, never throws (offline is a normal result), and applying a
 * delta never overwrites or deletes custom rows (SQLite store rule).
 */
export type CatalogSyncResult =
  | { status: 'updated'; version: number; plan: CatalogDeltaPlan }
  | { status: 'not-modified'; version: number }
  | { status: 'offline'; version: number }
  | { status: 'error'; version: number; message: string };

export interface CatalogSyncDeps {
  fetchFn?: typeof fetch;
  baseUrl?: string;
  now?: () => string;
}

/** Single-flight per repository: concurrent triggers share one fetch. */
const inFlight = new WeakMap<object, Promise<CatalogSyncResult>>();

export function syncExerciseCatalog(
  repository: SqliteExerciseRepository,
  deps: CatalogSyncDeps = {},
): Promise<CatalogSyncResult> {
  const existing = inFlight.get(repository);
  if (existing) return existing;
  const run = runSync(repository, deps).finally(() => {
    inFlight.delete(repository);
  });
  inFlight.set(repository, run);
  return run;
}

async function runSync(
  repository: SqliteExerciseRepository,
  deps: CatalogSyncDeps,
): Promise<CatalogSyncResult> {
  const sinceVersion = await repository.catalogVersion();
  let response: { data: unknown; status: number };
  try {
    response = await getExerciseCatalogDelta({ sinceVersion }, {
      fetchFn: deps.fetchFn,
      baseUrl: deps.baseUrl,
    } as MutatorOptions as RequestInit);
  } catch {
    // Airplane mode / no server: local catalog keeps serving.
    return { status: 'offline', version: sinceVersion };
  }
  if (response.status === 304) {
    return { status: 'not-modified', version: sinceVersion };
  }
  if (response.status !== 200) {
    return {
      status: 'error',
      version: sinceVersion,
      message: `Catalog delta request failed (${response.status}).`,
    };
  }
  const parsed = exerciseCatalogDeltaSchema.safeParse(response.data);
  if (!parsed.success) {
    return {
      status: 'error',
      version: sinceVersion,
      message: 'Catalog delta response did not match the contract.',
    };
  }
  const appliedAt = (deps.now ?? (() => new Date().toISOString()))();
  const plan = await repository.applyCatalogDelta(
    {
      version: parsed.data.version,
      sinceVersion: parsed.data.sinceVersion,
      upserts: parsed.data.upserts,
      deletedIds: parsed.data.deletedIds,
    },
    appliedAt,
  );
  return { status: 'updated', version: plan.nextVersion, plan };
}
