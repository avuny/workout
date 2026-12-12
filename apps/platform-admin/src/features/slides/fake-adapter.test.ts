import { describe, expect, it } from 'vitest';
import { ONBOARDING_MAX_SLIDES, type AdminSlide } from '@avuny/workout-contracts';
import { SlideAdminError } from './api';
import { createFakeSlideAdminApi } from './fake-adapter';

const png = { name: 'slide.png', type: 'image/png', size: 2048, bytes: new ArrayBuffer(2048) };

function slide(overrides: Partial<AdminSlide> = {}): AdminSlide {
  return {
    id: 'a0d1c0f0-0000-4000-8000-00000000000a',
    title: 'Train anywhere',
    subtitle: null,
    imageUrl: 'https://cdn.example.com/slides/a.png',
    imageMimeType: 'image/png',
    imageByteSize: 2048,
    position: 0,
    isActive: true,
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

describe('fake slides admin adapter', () => {
  it('creates a slide from an uploaded image and appends it', async () => {
    const api = createFakeSlideAdminApi([slide()]);
    const image = await api.uploadImage(png);
    const created = await api.create({ title: 'Track everything', subtitle: null, ...image });
    expect(created.position).toBe(1);
    expect(created.isActive).toBe(true);
    expect((await api.list()).map((item) => item.title)).toEqual(['Train anywhere', 'Track everything']);
  });

  it('rejects a wrong image type and an oversized image before any upload', async () => {
    const api = createFakeSlideAdminApi();
    await expect(
      api.uploadImage({ name: 'a.gif', type: 'image/gif', size: 1024, bytes: new ArrayBuffer(1024) }),
    ).rejects.toMatchObject({ code: 'IMAGE_TYPE_NOT_ALLOWED' });
    await expect(
      api.uploadImage({ name: 'big.png', type: 'image/png', size: 5_000_000, bytes: new ArrayBuffer(8) }),
    ).rejects.toMatchObject({ code: 'IMAGE_TOO_LARGE' });
  });

  it('validates with the contract schemas, not ad-hoc checks', async () => {
    const api = createFakeSlideAdminApi();
    const image = await api.uploadImage(png);
    await expect(api.create({ title: '   ', subtitle: null, ...image })).rejects.toBeInstanceOf(
      SlideAdminError,
    );
    await expect(api.update(slide().id, {})).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('reorders and refuses a partial or repeated order', async () => {
    const first = slide();
    const second = slide({ id: 'b0d1c0f0-0000-4000-8000-00000000000b', title: 'Second', position: 1 });
    const api = createFakeSlideAdminApi([first, second]);

    const reordered = await api.reorder([second.id, first.id]);
    expect(reordered.map((item) => item.id)).toEqual([second.id, first.id]);

    await expect(api.reorder([first.id])).rejects.toMatchObject({ code: 'SLIDE_ORDER_INVALID' });
    await expect(api.reorder([first.id, first.id])).rejects.toMatchObject({ code: 'SLIDE_ORDER_INVALID' });
  });

  it('deactivates without deleting, and 404s on an unknown id', async () => {
    const api = createFakeSlideAdminApi([slide()]);
    const deactivated = await api.setActive(slide().id, false);
    expect(deactivated.isActive).toBe(false);
    expect(await api.list()).toHaveLength(1);
    await expect(api.setActive('missing', true)).rejects.toMatchObject({ code: 'SLIDE_NOT_FOUND' });
  });

  it('enforces the slide cap', async () => {
    const seed = Array.from({ length: ONBOARDING_MAX_SLIDES }, (_, index) =>
      slide({
        id: `c0d1c0f0-0000-4000-8000-0000000000${String(index).padStart(2, '0')}`,
        title: `Slide ${index}`,
        position: index,
      }),
    );
    const api = createFakeSlideAdminApi(seed);
    const image = await api.uploadImage(png);
    await expect(api.create({ title: 'One too many', subtitle: null, ...image })).rejects.toMatchObject({
      code: 'SLIDE_LIMIT_REACHED',
    });
  });
});
