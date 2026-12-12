import { and, asc, eq, isNull } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { onboardingSlides } from '@avuny/workout-db';
import type * as dbSchema from '@avuny/workout-db';
import { onboardingImageMimeTypeSchema, type OnboardingImageMimeType } from '@avuny/workout-contracts';
import type { SlidePatch, SlideRecord, SlideRepository } from './repository';

/**
 * Postgres implementation of the slide repository. It takes an already-built
 * Drizzle client and never reads a connection string, environment variable or
 * secret: whoever provisions the database owns that, and the composition root
 * passes the client in. Nothing here is bound until a database exists.
 */
export type SlideDatabase = PostgresJsDatabase<typeof dbSchema>;

function toRecord(row: typeof onboardingSlides.$inferSelect): SlideRecord {
  const mime: OnboardingImageMimeType = onboardingImageMimeTypeSchema.safeParse(row.imageMimeType)
    .success
    ? (row.imageMimeType as OnboardingImageMimeType)
    : 'image/png';
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    imageUrl: row.imageUrl,
    imageMimeType: mime,
    imageByteSize: row.imageByteSize,
    position: row.position,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
  };
}

export class DrizzleSlideRepository implements SlideRepository {
  constructor(private readonly db: SlideDatabase) {}

  async list(): Promise<SlideRecord[]> {
    const rows = await this.db
      .select()
      .from(onboardingSlides)
      .where(isNull(onboardingSlides.deletedAt))
      .orderBy(asc(onboardingSlides.position), asc(onboardingSlides.createdAt));
    return rows.map(toRecord);
  }

  async findById(id: string): Promise<SlideRecord | null> {
    const rows = await this.db
      .select()
      .from(onboardingSlides)
      .where(and(eq(onboardingSlides.id, id), isNull(onboardingSlides.deletedAt)))
      .limit(1);
    const row = rows[0];
    return row ? toRecord(row) : null;
  }

  async insert(record: SlideRecord): Promise<SlideRecord> {
    const rows = await this.db
      .insert(onboardingSlides)
      .values({
        id: record.id,
        title: record.title,
        subtitle: record.subtitle,
        imageUrl: record.imageUrl,
        imageMimeType: record.imageMimeType,
        imageByteSize: record.imageByteSize,
        position: record.position,
        isActive: record.isActive,
        createdAt: new Date(record.createdAt),
        updatedAt: new Date(record.updatedAt),
        deletedAt: record.deletedAt ? new Date(record.deletedAt) : null,
      })
      .returning();
    const row = rows[0];
    if (!row) throw new Error('Slide insert returned no row.');
    return toRecord(row);
  }

  async update(id: string, patch: SlidePatch, updatedAt: string): Promise<SlideRecord | null> {
    const rows = await this.db
      .update(onboardingSlides)
      .set({ ...patch, updatedAt: new Date(updatedAt) })
      .where(and(eq(onboardingSlides.id, id), isNull(onboardingSlides.deletedAt)))
      .returning();
    const row = rows[0];
    return row ? toRecord(row) : null;
  }

  /** One transaction: a half-applied order would leave the carousel wrong. */
  async reorder(ids: string[], updatedAt: string): Promise<SlideRecord[]> {
    return this.db.transaction(async (tx) => {
      for (const [position, id] of ids.entries()) {
        await tx
          .update(onboardingSlides)
          .set({ position, updatedAt: new Date(updatedAt) })
          .where(and(eq(onboardingSlides.id, id), isNull(onboardingSlides.deletedAt)));
      }
      const rows = await tx
        .select()
        .from(onboardingSlides)
        .where(isNull(onboardingSlides.deletedAt))
        .orderBy(asc(onboardingSlides.position), asc(onboardingSlides.createdAt));
      return rows.map(toRecord);
    });
  }
}
