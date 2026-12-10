// Single composition root. Wire db/services here; no per-module deps files.
export type Deps = Record<string, never>; /* db, services added per module */
export const createDeps = (): Deps => ({});
