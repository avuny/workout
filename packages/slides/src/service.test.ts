import { describe, expect, it } from 'vitest';
import { ONBOARDING_MAX_SLIDES } from '@avuny/workout-contracts';
import { InMemorySlideRepository } from './repository';
import { SlideServiceError, createSlideService, type SlideService } from './service';
import { InMemorySlideImageStorage } from './storage';

const image = {
  imageUrl: 'https://cdn.example.com/slides/welcome.webp',
  imageMimeType: 'image/webp' as const,
  imageByteSize: 240_000,
};

function setup(): SlideService {
  let tick = 0;
  return createSlideService({
    repository: new InMemorySlideRepository(),
    storage: new InMemorySlideImageStorage(),
    // Deterministic clock: each call moves forward so versions change.
    now: () => new Date(Date.UTC(2026, 11, 11, 0, 0, tick++)),
  });
}

async function seeded(): Promise<{ service: SlideService; ids: string[] }> {
  const service = setup();
  const first = await service.createSlide({ title: 'Train anywhere', ...image });
  const second = await service.createSlide({ title: 'Track everything', ...image });
  const third = await service.createSlide({ title: 'Stay consistent', ...image });
  return { service, ids: [first.id, second.id, third.id] };
}

function png(size: number): ArrayBuffer {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return bytes.buffer;
}

describe('onboarding slide service', () => {
  it('publishes active slides in position order without admin fields', async () => {
    const { service } = await seeded();
    const published = await service.listPublic();
    expect(published.slides.map((slide) => slide.title)).toEqual([
      'Train anywhere',
      'Track everything',
      'Stay consistent',
    ]);
    expect(published.slides[0]).not.toHaveProperty('isActive');
    expect(published.slides[0]).not.toHaveProperty('position');
    expect(published.version.length).toBeGreaterThan(0);
  });

  it('drops a deactivated slide from the public list but keeps it in the admin list', async () => {
    const { service, ids } = await seeded();
    await service.setActive(ids[1]!, { isActive: false });
    expect((await service.listPublic()).slides).toHaveLength(2);
    const admin = await service.listAdmin();
    expect(admin.slides).toHaveLength(3);
    expect(admin.slides.find((slide) => slide.id === ids[1])?.isActive).toBe(false);
  });

  it('reorders and changes the published version', async () => {
    const { service, ids } = await seeded();
    const before = await service.listPublic();
    const reordered = await service.reorder({ slideIds: [ids[2]!, ids[0]!, ids[1]!] });
    expect(reordered.slides.map((slide) => slide.id)).toEqual([ids[2], ids[0], ids[1]]);
    const after = await service.listPublic();
    expect(after.slides.map((slide) => slide.title)[0]).toBe('Stay consistent');
    expect(after.version).not.toBe(before.version);
  });

  it('keeps the published version stable while the published set is unchanged', async () => {
    const { service, ids } = await seeded();
    const first = await service.listPublic();
    // The clock moves on between calls; the version must not.
    const second = await service.listPublic();
    expect(second.version).toBe(first.version);

    // Editing a slide that is not published leaves the carousel untouched, so a
    // cached client must not be invalidated for a change it cannot see.
    await service.setActive(ids[1]!, { isActive: false });
    const afterDeactivate = await service.listPublic();
    await service.updateSlide(ids[1]!, { title: 'Track everything, later' });
    const afterEditOfUnpublished = await service.listPublic();
    expect(afterEditOfUnpublished.version).toBe(afterDeactivate.version);
    expect(afterEditOfUnpublished.slides.map((slide) => slide.title)).not.toContain(
      'Track everything, later',
    );
  });

  it('changes the published version when a published slide is edited', async () => {
    const { service, ids } = await seeded();
    const before = await service.listPublic();
    await service.updateSlide(ids[0]!, { title: 'Train anywhere, every day' });
    const after = await service.listPublic();
    expect(after.version).not.toBe(before.version);
    expect(after.slides.map((slide) => slide.title)).toContain('Train anywhere, every day');
  });

  it('rejects a reorder that is not a full permutation', async () => {
    const { service, ids } = await seeded();
    await expect(service.reorder({ slideIds: [ids[0]!, ids[1]!] })).rejects.toMatchObject({
      code: 'SLIDE_ORDER_INVALID',
      status: 409,
    });
    await expect(
      service.reorder({ slideIds: [ids[0]!, ids[1]!, ids[1]!] }),
    ).rejects.toBeInstanceOf(SlideServiceError);
  });

  it('updates a slide and 404s for an unknown id', async () => {
    const { service, ids } = await seeded();
    const updated = await service.updateSlide(ids[0]!, { title: 'Train anywhere, anytime' });
    expect(updated.title).toBe('Train anywhere, anytime');
    await expect(service.updateSlide('missing-id', { title: 'x' })).rejects.toMatchObject({
      code: 'SLIDE_NOT_FOUND',
      status: 404,
    });
  });

  it('rejects invalid input at the contract boundary', async () => {
    const service = setup();
    await expect(service.createSlide({ title: '   ', ...image })).rejects.toMatchObject({
      code: 'VALIDATION',
    });
    await expect(service.updateSlide('any', {})).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(service.setActive('any', {})).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('caps the number of slides', async () => {
    const service = setup();
    for (let i = 0; i < ONBOARDING_MAX_SLIDES; i++) {
      await service.createSlide({ title: `Slide ${i}`, ...image });
    }
    await expect(service.createSlide({ title: 'One too many', ...image })).rejects.toMatchObject({
      code: 'SLIDE_LIMIT_REACHED',
      status: 409,
    });
  });

  it('validates an upload by type and size before storing it', async () => {
    const service = setup();
    await expect(
      service.uploadImage({ bytes: new ArrayBuffer(1024), mimeType: 'image/gif', filename: 'a.gif' }),
    ).rejects.toMatchObject({ code: 'IMAGE_TYPE_NOT_ALLOWED', status: 400 });
    await expect(
      service.uploadImage({
        bytes: png(3 * 1024 * 1024),
        mimeType: 'image/png',
        filename: 'big.png',
      }),
    ).rejects.toMatchObject({ code: 'IMAGE_TOO_LARGE', status: 400 });
    const stored = await service.uploadImage({
      bytes: png(2048),
      mimeType: 'image/png',
      filename: 'ok.png',
    });
    expect(stored).toMatchObject({ mimeType: 'image/png', byteSize: 2048 });
    expect(stored.url).toContain('memory://slides/');
  });
});
