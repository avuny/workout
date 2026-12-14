import type { AdminSlide } from '@avuny/workout-contracts';

/**
 * Onboarding slides persistence port (Slice 2, #10). The service depends on this
 * interface only; the Drizzle/Postgres implementation lands with the admin API
 * once the platform server has a database. Rows are never hard-deleted: a slide
 * is deactivated, so the mobile carousel can disappear it without losing it.
 */
export interface SlideRecord {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  imageMimeType: AdminSlide['imageMimeType'];
  imageByteSize: number;
  position: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type SlidePatch = Partial<
  Pick<SlideRecord, 'title' | 'subtitle' | 'imageUrl' | 'imageMimeType' | 'imageByteSize' | 'isActive'>
>;

export interface SlideRepository {
  /** Live rows, ordered by position ascending. */
  list(): Promise<SlideRecord[]>;
  findById(id: string): Promise<SlideRecord | null>;
  insert(record: SlideRecord): Promise<SlideRecord>;
  update(id: string, patch: SlidePatch, updatedAt: string): Promise<SlideRecord | null>;
  /** Applies a full permutation of live slide ids to positions 0..n-1 in one step. */
  reorder(ids: string[], updatedAt: string): Promise<SlideRecord[]>;
}

/** Dev/test implementation. Loses data on restart; never bound outside dev/test. */
export class InMemorySlideRepository implements SlideRepository {
  private readonly rows = new Map<string, SlideRecord>();

  async list(): Promise<SlideRecord[]> {
    return [...this.rows.values()]
      .filter((row) => row.deletedAt === null)
      .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));
  }

  async findById(id: string): Promise<SlideRecord | null> {
    const row = this.rows.get(id);
    return row && row.deletedAt === null ? row : null;
  }

  async insert(record: SlideRecord): Promise<SlideRecord> {
    this.rows.set(record.id, record);
    return record;
  }

  async update(id: string, patch: SlidePatch, updatedAt: string): Promise<SlideRecord | null> {
    const row = this.rows.get(id);
    if (!row || row.deletedAt !== null) return null;
    const next: SlideRecord = { ...row, ...patch, updatedAt };
    this.rows.set(id, next);
    return next;
  }

  async reorder(ids: string[], updatedAt: string): Promise<SlideRecord[]> {
    const reordered: SlideRecord[] = [];
    ids.forEach((id, position) => {
      const row = this.rows.get(id);
      if (!row || row.deletedAt !== null) return;
      const next: SlideRecord = { ...row, position, updatedAt };
      this.rows.set(id, next);
      reordered.push(next);
    });
    return reordered;
  }
}
