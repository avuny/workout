import type { CatalogExercise } from '@avuny/workout-contracts';

/** Catalog persistence port. Rows include tombstones (deletedAt set). */
export interface CatalogRepository {
  list(): Promise<CatalogExercise[]>;
  getVersion(): Promise<number>;
  /** Insert/replace a row and advance the catalog version atomically. */
  put(row: CatalogExercise, version: number): Promise<CatalogExercise>;
}

export class InMemoryCatalogRepository implements CatalogRepository {
  private rows: CatalogExercise[];
  private version: number;
  constructor(seed: CatalogExercise[] = [], version = 0) {
    this.rows = seed.map((r) => ({ ...r, secondaryMuscles: [...r.secondaryMuscles] }));
    this.version = version;
  }
  async list(): Promise<CatalogExercise[]> {
    return this.rows.map((r) => ({ ...r, secondaryMuscles: [...r.secondaryMuscles] }));
  }
  async getVersion(): Promise<number> {
    return this.version;
  }
  async put(row: CatalogExercise, version: number): Promise<CatalogExercise> {
    const i = this.rows.findIndex((r) => r.id === row.id);
    if (i >= 0) this.rows[i] = { ...row };
    else this.rows.push({ ...row });
    this.version = Math.max(this.version, version);
    return { ...row };
  }
}
