import { describe, expect, it } from 'vitest';
import {
  InMemorySlideImageStorage,
  InMemorySlideRepository,
  createSlideService,
  type SlideService,
} from '@avuny/workout-slides';
import { createApp } from '../../index';
import type { AuthPrincipal } from '../../route-builder';

const image = {
  imageUrl: 'https://cdn.example.com/slides/welcome.webp',
  imageMimeType: 'image/webp' as const,
  imageByteSize: 240_000,
};

function service(): SlideService {
  return createSlideService({
    repository: new InMemorySlideRepository(),
    storage: new InMemorySlideImageStorage(),
  });
}

const writer = async (): Promise<AuthPrincipal> => ({ userId: 'admin-1', permissions: ['slides:write'] });
const reader = async (): Promise<AuthPrincipal> => ({ userId: 'user-1', permissions: ['catalog:read'] });
const anonymous = async (): Promise<AuthPrincipal | null> => null;

function appWith(options: Parameters<typeof createApp>[1]) {
  const slides = service();
  return { slides, app: createApp({ slides }, options) };
}

function post(body: unknown): RequestInit {
  return { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}

describe('admin slide API boundary', () => {
  it('refuses every route when no authenticate hook is configured', async () => {
    const { app } = appWith({});
    const res = await app.request('/admin/slides');
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('FORBIDDEN');
    expect(body.error.message).toContain('not configured');
  });

  it('answers 401 for a caller with no session', async () => {
    const { app } = appWith({ authenticate: anonymous });
    const res = await app.request('/admin/slides');
    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('UNAUTHORIZED');
  });

  it('answers 403 for a signed-in principal without slides:write', async () => {
    const { app } = appWith({ authenticate: reader });
    const res = await app.request('/admin/slides');
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('FORBIDDEN');
  });

  it('serves the admin list to a principal holding slides:write', async () => {
    const { slides, app } = appWith({ authenticate: writer });
    await slides.createSlide({ title: 'Train anywhere', ...image });
    const res = await app.request('/admin/slides');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { slides: { title: string; isActive: boolean }[] };
    expect(body.slides).toHaveLength(1);
    expect(body.slides[0]?.isActive).toBe(true);
  });
});

describe('admin slide API behaviour', () => {
  it('creates, edits, deactivates and reorders through the routes', async () => {
    const { app } = appWith({ authenticate: writer });

    const first = await app.request('/admin/slides', post({ title: 'Train anywhere', ...image }));
    expect(first.status).toBe(201);
    const firstSlide = (await first.json()) as { id: string };
    const second = await app.request('/admin/slides', post({ title: 'Track everything', ...image }));
    const secondSlide = (await second.json()) as { id: string };

    const patched = await app.request(`/admin/slides/${firstSlide.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Train anywhere, every day' }),
    });
    expect(patched.status).toBe(200);
    expect(((await patched.json()) as { title: string }).title).toBe('Train anywhere, every day');

    const deactivated = await app.request(`/admin/slides/${firstSlide.id}/active`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ isActive: false }),
    });
    expect(deactivated.status).toBe(200);
    expect(((await deactivated.json()) as { isActive: boolean }).isActive).toBe(false);

    const reordered = await app.request(
      '/admin/slides/reorder',
      post({ slideIds: [secondSlide.id, firstSlide.id] }),
    );
    expect(reordered.status).toBe(200);
    const order = (await reordered.json()) as { slides: { id: string }[] };
    expect(order.slides.map((slide) => slide.id)).toEqual([secondSlide.id, firstSlide.id]);
  });

  it('rejects an invalid body with 400 VALIDATION', async () => {
    const { app } = appWith({ authenticate: writer });
    const res = await app.request('/admin/slides', post({ title: '' }));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('VALIDATION');
  });

  it('rejects a reorder that is not the full set with 409', async () => {
    const { app } = appWith({ authenticate: writer });
    const first = (await (
      await app.request('/admin/slides', post({ title: 'First', ...image }))
    ).json()) as { id: string };
    await app.request('/admin/slides', post({ title: 'Second', ...image }));
    const res = await app.request('/admin/slides/reorder', post({ slideIds: [first.id] }));
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('SLIDE_ORDER_INVALID');
  });

  it('answers 404 for an unknown slide', async () => {
    const { app } = appWith({ authenticate: writer });
    const res = await app.request('/admin/slides/0b6f4a3c-0000-4000-8000-000000000000/active', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ isActive: false }),
    });
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('SLIDE_NOT_FOUND');
  });
});

describe('admin slide image upload', () => {
  function form(bytes: Uint8Array, type: string, name = 'slide.png'): RequestInit {
    const data = new FormData();
    data.set('image', new File([new Uint8Array(bytes)], name, { type }));
    return { method: 'POST', body: data };
  }

  it('accepts an allowed image and returns its stored url, type and size', async () => {
    const { app } = appWith({ authenticate: writer });
    const res = await app.request('/admin/slides/image', form(new Uint8Array([137, 80, 78, 71]), 'image/png'));
    expect(res.status).toBe(201);
    const stored = (await res.json()) as { url: string; mimeType: string; byteSize: number };
    expect(stored.mimeType).toBe('image/png');
    expect(stored.byteSize).toBe(4);
    expect(stored.url).toContain('memory://slides/');
  });

  it('rejects a disallowed type with 400 IMAGE_TYPE_NOT_ALLOWED', async () => {
    const { app } = appWith({ authenticate: writer });
    const res = await app.request('/admin/slides/image', form(new Uint8Array([1, 2, 3]), 'image/gif'));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('IMAGE_TYPE_NOT_ALLOWED');
  });

  it('rejects an oversized image with 400 IMAGE_TOO_LARGE', async () => {
    const { app } = appWith({ authenticate: writer });
    const res = await app.request(
      '/admin/slides/image',
      form(new Uint8Array(2 * 1024 * 1024 + 1), 'image/png'),
    );
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('IMAGE_TOO_LARGE');
  });

  it('rejects a request with no file', async () => {
    const { app } = appWith({ authenticate: writer });
    const data = new FormData();
    const res = await app.request('/admin/slides/image', { method: 'POST', body: data });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('VALIDATION');
  });
});
