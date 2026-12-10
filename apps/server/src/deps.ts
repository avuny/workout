// Single composition root. Wire db/services here; no per-module deps files.
export interface Deps { /* db, services added per module */ }
export const createDeps = (): Deps => ({});
