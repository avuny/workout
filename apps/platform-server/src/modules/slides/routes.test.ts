import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import {
  InMemorySlideImageStorage,
  InMemorySlideRepository,
  createSlideService,
} from '@avuny/workout-slides';
import {
  CATALOG_SEED,
  CATALOG_SEED_VERSION,
  InMemoryCatalogRepository,
  createCatalogService,
} from '@avuny/workout-catalog';
import { createApp } from '../../index';
import type { Deps } from '../../deps';
import { registerRoutes, type AuthVariables } from '../../route-builder';
import { InMemoryAdminAuthRepository } from '../admin-auth/repository';
import { createAdminAuthService } from '../admin-auth/service';
import { createAuditLog } from '../audit/log';
import { createPlanService } from '../plans/service';
import { createOverrideService } from '../overrides/service';
import { adminSlideRoutes } from './routes';

const image = {
  imageUrl: 'https://cdn.example.com/slides/welcome.webp',
  imageMimeType: 'image/webp' as const,
  imageByteSize: 240_000,
};

const SEED = { email: 'admin@example.com', password: 'correct horse battery' };

function png(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return bytes;
}

function deps(): Deps {
  const adminAuthRepository = new InMemoryAdminAuthRepository();
  return {
    appEnv: 'development',
    adminAuthRepository,
    adminAuth: createAdminAuthService({ repository: adminAuthRepository }),
    slides: createSlideService({
      repository: new InMemorySlideRepository(),
      storage: new InMemorySlideImageStorage(),
    }),
    audit: createAuditLog(),
    plans: createPlanService(),
    overrides: createOverrideService({ plans: createPlanService() }),
    catalog: createCatalogService({
      repository: new InMemoryCatalogRepository(CATALOG_SEED, CATALOG_SEED_VERSION),
    }),
  };
}

async function signedIn() {
  const d = deps();
  await d.adminAuth.seed(SEED);
  const session = await d.adminAuth.signIn(SEED);
  return { ...d, app: createApp(d), token: session.token };
}

function auth(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
}

describe('admin slide API boundary', () => {
  it('refuses every permissioned route when the builder has no authenticate hook', async () => {
    const { slides } = deps();
    const hono = new Hono<{ Variables: AuthVariables }>();
    registerRoutes(hono, adminSlideRoutes(slides));
    const res = await hono.request('/admin/slides');
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('FORBIDDEN');
    expect(body.error.message).toContain('not configured');
  });

  it('answers 401 for an anonymous caller', async () => {
    const res = await createApp(deps()).request('/admin/slides');
    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('UNAUTHORIZED');
  });

  it('answers 403 for a principal without slides:write', async () => {
    const app = createApp(deps(), {
      authenticate: async () => ({ userId: 'user-1', permissions: ['auth:session:read'] }),
    });
    const res = await app.request('/admin/slides');
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('FORBIDDEN');
  });
});

describe('admin slide API through the real admin boundary', () => {
  it('creates a slide from the image the upload route just stored', async () => {
    const { app, token } = await signedIn();

    const form = new FormData();
    form.set('image', new File([new Uint8Array(png(64))], 'slide.png', { type: 'image/png' }));
    const upload = await app.request('/admin/slides/image', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: form,
    });
    expect(upload.status).toBe(201);
    const stored = (await upload.json()) as { imageUrl: string; imageMimeType: string; imageByteSize: number };

    // The admin screen posts the upload response straight into create, so the two
    // wire shapes have to be the same one. This is the seam the fake adapter hid.
    const created = await app.request('/admin/slides', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({ title: 'Train anywhere', ...stored }),
    });
    expect(created.status).toBe(201);
    const body = (await created.json()) as { imageUrl: string; title: string };
    expect(body.imageUrl).toBe(stored.imageUrl);
    expect(body.title).toBe('Train anywhere');
  });


  it('signs an admin in, then creates, edits, deactivates and reorders', async () => {
    const { app, token } = await signedIn();

    const signIn = await app.request('/admin/auth/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(SEED),
    });
    expect(signIn.status).toBe(200);
    expect(((await signIn.json()) as { permissions: string[] }).permissions).toEqual(['slides:write', 'catalog:write', 'audit:read', 'plans:write', 'users:override']);

    const created = await app.request('/admin/slides', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({ title: 'Train anywhere', ...image }),
    });
    expect(created.status).toBe(201);
    const first = (await created.json()) as { id: string };
    const second = (await (
      await app.request('/admin/slides', {
        method: 'POST',
        headers: auth(token),
        body: JSON.stringify({ title: 'Track everything', ...image }),
      })
    ).json()) as { id: string };

    const list = await app.request('/admin/slides', { headers: auth(token) });
    expect(list.status).toBe(200);
    expect(((await list.json()) as { slides: unknown[] }).slides).toHaveLength(2);

    const patched = await app.request(`/admin/slides/${first.id}`, {
      method: 'PATCH',
      headers: auth(token),
      body: JSON.stringify({ title: 'Train anywhere, every day' }),
    });
    expect(patched.status).toBe(200);
    expect(((await patched.json()) as { title: string }).title).toBe('Train anywhere, every day');

    const deactivated = await app.request(`/admin/slides/${first.id}/active`, {
      method: 'PATCH',
      headers: auth(token),
      body: JSON.stringify({ isActive: false }),
    });
    expect(deactivated.status).toBe(200);

    const reordered = await app.request('/admin/slides/reorder', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({ slideIds: [second.id, first.id] }),
    });
    expect(reordered.status).toBe(200);
    expect(
      ((await reordered.json()) as { slides: { id: string }[] }).slides.map((slide) => slide.id),
    ).toEqual([second.id, first.id]);
  });

  it('reports the signed-in admin and rejects the token after sign-out', async () => {
    const { app, token } = await signedIn();

    const me = await app.request('/admin/auth/me', { headers: auth(token) });
    expect(me.status).toBe(200);
    expect(((await me.json()) as { admin: { email: string } }).admin.email).toBe(SEED.email);

    const out = await app.request('/admin/auth/sign-out', { method: 'POST', headers: auth(token) });
    expect(out.status).toBe(204);

    const after = await app.request('/admin/slides', { headers: auth(token) });
    expect(after.status).toBe(401);
  });

  it('rejects a wrong password with a generic 401', async () => {
    const { app } = await signedIn();
    const res = await app.request('/admin/auth/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...SEED, password: 'not the password' }),
    });
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe('INVALID_CREDENTIALS');
    expect(body.error.message).toBe('Email or password is incorrect.');
  });
});

describe('admin slide API errors', () => {
  it('rejects an invalid body with 400 VALIDATION', async () => {
    const { app, token } = await signedIn();
    const res = await app.request('/admin/slides', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({ title: '' }),
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('VALIDATION');
  });

  it('rejects a reorder that is not the full set with 409', async () => {
    const { app, token } = await signedIn();
    const first = (await (
      await app.request('/admin/slides', {
        method: 'POST',
        headers: auth(token),
        body: JSON.stringify({ title: 'First', ...image }),
      })
    ).json()) as { id: string };
    await app.request('/admin/slides', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({ title: 'Second', ...image }),
    });
    const res = await app.request('/admin/slides/reorder', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({ slideIds: [first.id] }),
    });
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('SLIDE_ORDER_INVALID');
  });

  it('answers 404 for an unknown slide', async () => {
    const { app, token } = await signedIn();
    const res = await app.request('/admin/slides/0b6f4a3c-0000-4000-8000-000000000000/active', {
      method: 'PATCH',
      headers: auth(token),
      body: JSON.stringify({ isActive: false }),
    });
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('SLIDE_NOT_FOUND');
  });
});

describe('admin slide image upload', () => {
  function form(bytes: Uint8Array, type: string, name = 'slide.png'): { method: string; body: FormData } {
    const data = new FormData();
    data.set('image', new File([new Uint8Array(bytes)], name, { type }));
    return { method: 'POST', body: data };
  }

  it('accepts an allowed image and answers with the contract image fields', async () => {
    const { app, token } = await signedIn();
    const res = await app.request('/admin/slides/image', {
      ...form(png(16), 'image/png'),
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(201);
    // The contract's names, not the storage port's: this response is posted
    // straight back as the image part of create.
    const stored = (await res.json()) as { imageUrl: string; imageMimeType: string; imageByteSize: number };
    expect(stored.imageMimeType).toBe('image/png');
    expect(stored.imageByteSize).toBe(16);
    expect(stored.imageUrl).toContain('memory://slides/');
  });

  it('rejects a disallowed type with 400 IMAGE_TYPE_NOT_ALLOWED', async () => {
    const { app, token } = await signedIn();
    const res = await app.request('/admin/slides/image', {
      ...form(new Uint8Array([1, 2, 3]), 'image/gif'),
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('IMAGE_TYPE_NOT_ALLOWED');
  });

  it('rejects an oversized image with 400 IMAGE_TOO_LARGE', async () => {
    const { app, token } = await signedIn();
    const res = await app.request('/admin/slides/image', {
      ...form(png(2 * 1024 * 1024 + 1), 'image/png'),
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('IMAGE_TOO_LARGE');
  });

  it('rejects bytes that do not match the declared image type', async () => {
    const { app, token } = await signedIn();
    const res = await app.request('/admin/slides/image', {
      ...form(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), 'image/png'),
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('IMAGE_TYPE_NOT_ALLOWED');
  });

  it('rejects a request with no file', async () => {
    const { app, token } = await signedIn();
    const res = await app.request('/admin/slides/image', {
      method: 'POST',
      body: new FormData(),
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('VALIDATION');
  });
});

describe('admin API CORS', () => {
  it('answers a preflight from the admin dev origin with the allowed headers', async () => {
    const app = createApp(deps());
    const res = await app.request('/admin/auth/sign-in', {
      method: 'OPTIONS',
      headers: {
        origin: 'http://localhost:5174',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type,authorization',
      },
    });
    expect(res.status).toBeLessThan(300);
    expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:5174');
    expect(res.headers.get('access-control-allow-headers')?.toLowerCase()).toContain('authorization');
  });

  it('does not hand an allow-origin to an unknown origin', async () => {
    const app = createApp(deps());
    const res = await app.request('/admin/slides', {
      headers: { origin: 'https://evil.example' },
    });
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('admin slide image upload request shape', () => {
  it('answers 400, not 500, for a body that is not multipart', async () => {
    const { app, token } = await signedIn();
    const res = await app.request('/admin/slides/image', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ image: 'not-a-file' }),
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('VALIDATION');
  });

  it('refuses an oversized declared body before reading it', async () => {
    const { app, token } = await signedIn();
    const res = await app.request('/admin/slides/image', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'multipart/form-data; boundary=x',
        'content-length': String(2 * 1024 * 1024 + 128 * 1024),
      },
      body: 'ignored',
    });
    expect(res.status).toBe(413);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('IMAGE_TOO_LARGE');
  });
});
