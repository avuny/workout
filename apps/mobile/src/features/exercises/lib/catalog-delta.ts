import type { LocalExercise } from '../types';

/**
 * Catalog delta planning (posted shape, issue #18).
 *
 * The wire contract `exerciseCatalogDeltaSchema` lands in
 * packages/contracts once the shared edit named on #18 is unblocked;
 * this input mirrors that posted shape and will import the contract
 * type then. Planning is pure so the custom-preservation rule is
 * testable without a database: the repository applies the plan in one
 * transaction, then advances catalog_state.version to nextVersion.
 */
export interface CatalogDeltaInput {
  version: number;
  sinceVersion: number;
  upserts: readonly LocalExercise[];
  deletedIds: readonly string[];
}

export interface CatalogDeltaPlan {
  /** Catalog rows to insert or update. Never includes custom rows. */
  upserts: LocalExercise[];
  /** Catalog row IDs to tombstone. Never includes custom rows. */
  deleteIds: string[];
  /** IDs skipped because a custom row owns them locally. */
  skippedCustomIds: string[];
  /** catalog_state.version after the plan is applied. */
  nextVersion: number;
}

export function planCatalogDelta(
  existing: readonly LocalExercise[],
  delta: CatalogDeltaInput,
  currentVersion = 0,
): CatalogDeltaPlan {
  // Stale or duplicate delivery (retry after a newer delta landed)
  // must not regress rows or tombstone newer catalog state: only the
  // version counter was monotonic before agent-021's PR #31 review.
  if (delta.version <= currentVersion) {
    return {
      upserts: [],
      deleteIds: [],
      skippedCustomIds: [],
      nextVersion: currentVersion,
    };
  }
  const customIds = new Set(
    existing.filter((row) => row.isCustom).map((row) => row.id),
  );
  const skippedCustomIds: string[] = [];

  const upserts = delta.upserts.filter((row) => {
    // A catalog delta only ever carries catalog rows; anything else is
    // a server bug and must not reach the local DB.
    if (row.isCustom || row.ownerUserId !== null) return false;
    if (customIds.has(row.id)) {
      skippedCustomIds.push(row.id);
      return false;
    }
    return true;
  });

  const deleteIds = delta.deletedIds.filter((id) => {
    if (customIds.has(id)) {
      skippedCustomIds.push(id);
      return false;
    }
    return true;
  });

  return {
    upserts,
    deleteIds,
    skippedCustomIds,
    // Never move the local version backwards.
    nextVersion: Math.max(delta.version, delta.sinceVersion, currentVersion),
  };
}

/**
 * Applies a delta to in-memory rows. The DB repository mirrors this in
 * one transaction; this pure version is the specification the
 * repository tests run against, and what the acceptance demo exercises
 * until the migration version is allocated.
 */
export function applyCatalogDelta(
  existing: readonly LocalExercise[],
  delta: CatalogDeltaInput,
  appliedAt: string,
  currentVersion = 0,
): { rows: LocalExercise[]; plan: CatalogDeltaPlan } {
  const plan = planCatalogDelta(existing, delta, currentVersion);
  const byId = new Map(existing.map((row) => [row.id, row]));

  for (const row of plan.upserts) byId.set(row.id, row);
  for (const id of plan.deleteIds) {
    const row = byId.get(id);
    if (row && !row.isCustom) {
      byId.set(id, { ...row, deletedAt: appliedAt, updatedAt: appliedAt });
    }
  }

  return { rows: [...byId.values()], plan };
}

/**
 * First-launch seed plan: seed only when no catalog rows exist yet, so
 * an upgrade or a delta-applied catalog is never overwritten by the
 * bundled seed. Custom rows do not block seeding and are never touched.
 */
export function planCatalogSeed(
  existing: readonly LocalExercise[],
  seed: readonly LocalExercise[],
): LocalExercise[] {
  const hasCatalogRows = existing.some((row) => !row.isCustom);
  if (hasCatalogRows) return [];
  const customIds = new Set(
    existing.filter((row) => row.isCustom).map((row) => row.id),
  );
  return seed.filter((row) => !customIds.has(row.id));
}
