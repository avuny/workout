import { describe, expect, it } from 'vitest';
import type { SlideRecord, SlideRepository } from './repository';

/**
 * One behaviour suite every SlideRepository implementation must pass. It runs
 * against the in-memory implementation today; when a database is reachable, the
 * Drizzle implementation joins it by calling this function with its own factory,
 * so the two cannot drift apart without a test failing.
 */
export function runSlideRepositoryContract(
  name: string,
  createRepository: () => Promise<SlideRepository>,
): void {
  const row = (overrides: Partial<SlideRecord> = {}): SlideRecord => ({
    id: crypto.randomUUID(),
    title: 'Train anywhere',
    subtitle: null,
    imageUrl: 'https://cdn.example.com/slides/a.webp',
    imageMimeType: 'image/webp',
    imageByteSize: 2048,
    position: 0,
    isActive: true,
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
    deletedAt: null,
    ...overrides,
  });

  describe(`SlideRepository contract: ${name}`, () => {
    it('returns live rows ordered by position', async () => {
      const repository = await createRepository();
      const second = row({ title: 'Second', position: 1 });
      const first = row({ title: 'First', position: 0 });
      await repository.insert(second);
      await repository.insert(first);
      const rows = await repository.list();
      expect(rows.map((item) => item.title)).toEqual(['First', 'Second']);
    });

    it('finds a row by id and returns null for an unknown or removed one', async () => {
      const repository = await createRepository();
      const created = await repository.insert(row());
      expect((await repository.findById(created.id))?.id).toBe(created.id);
      expect(await repository.findById('00000000-0000-4000-8000-000000000000')).toBeNull();

      const removed = row({ deletedAt: '2026-12-11T01:00:00.000Z' });
      await repository.insert(removed);
      expect(await repository.findById(removed.id)).toBeNull();
      expect((await repository.list()).some((item) => item.id === removed.id)).toBe(false);
    });

    it('applies a patch and bumps updatedAt', async () => {
      const repository = await createRepository();
      const created = await repository.insert(row());
      const updated = await repository.update(
        created.id,
        { title: 'Renamed', isActive: false },
        '2026-12-11T02:00:00.000Z',
      );
      expect(updated).toMatchObject({
        title: 'Renamed',
        isActive: false,
        updatedAt: '2026-12-11T02:00:00.000Z',
        createdAt: created.createdAt,
      });
      expect(await repository.update('00000000-0000-4000-8000-000000000000', { title: 'x' }, '2026-12-11T02:00:00.000Z')).toBeNull();
    });

    it('rewrites every position in one call', async () => {
      const repository = await createRepository();
      const a = await repository.insert(row({ title: 'A', position: 0 }));
      const b = await repository.insert(row({ title: 'B', position: 1 }));
      const c = await repository.insert(row({ title: 'C', position: 2 }));

      const reordered = await repository.reorder([c.id, a.id, b.id], '2026-12-11T03:00:00.000Z');
      expect(reordered.map((item) => item.title)).toEqual(['C', 'A', 'B']);
      expect(reordered.map((item) => item.position)).toEqual([0, 1, 2]);
      expect(reordered.every((item) => item.updatedAt === '2026-12-11T03:00:00.000Z')).toBe(true);
      expect((await repository.list()).map((item) => item.title)).toEqual(['C', 'A', 'B']);
    });

    it('leaves rows it was not given alone when reordering', async () => {
      const repository = await createRepository();
      const a = await repository.insert(row({ title: 'A', position: 0 }));
      const b = await repository.insert(row({ title: 'B', position: 1 }));
      await repository.insert(row({ title: 'C', position: 2 }));

      await repository.reorder([b.id, a.id], '2026-12-11T04:00:00.000Z');
      const rows = await repository.list();
      expect(rows).toHaveLength(3);
      expect(rows.map((item) => item.title).slice(0, 2)).toEqual(['B', 'A']);
    });
  });
}
