import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import {
  CATALOG_SEED,
  CATALOG_SEED_VERSION,
  InMemoryCatalogRepository,
  createCatalogService,
} from '@avuny/workout-catalog';
import {
  InMemorySlideImageStorage,
  InMemorySlideRepository,
  createSlideService,
} from '@avuny/workout-slides';
import { createApp } from '../../index';
import type { Deps } from '../../deps';
import { registerRoutes, type AuthVariables } from '../../route-builder';
import { InMemoryAdminAuthRepository } from '../admin-auth/repository';
import { createAdminAuthService } from '../admin-auth/service';
import { createAuditLog } from '../audit/log';
import { createPlanService } from '../plans/service';
import { createOverrideService } from '../overrides/service';
import { adminCatalogRoutes } from './routes';

const SEED = { email: 'admin@example.com', password: 'correct horse battery' };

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

describe('admin catalog API boundary', () => {
  it('refuses permissioned routes when the builder has no authenticate hook', async () => {
    const { catalog } = deps();
    const hono = new Hono<{ Variables: AuthVariables }>();
    registerRoutes(hono, adminCatalogRoutes(catalog));
    const res = await hono.request('/admin/catalog/exercises');
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('FORBIDDEN');
  });

  it('answers 401 for an anonymous caller and 403 without catalog:write', async () => {
    const anon = await createApp(deps()).request('/admin/catalog/exercises');
    expect(anon.status).toBe(401);
    const app = createApp(deps(), {
      authenticate: async () => ({ userId: 'user-1', permissions: ['slides:write'] }),
    });
    const res = await app.request('/admin/catalog/exercises');
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('FORBIDDEN');
  });
});

describe('admin catalog API through the real admin boundary', () => {
  it('lists the seeded catalog, then create/edit/delete arrive in the delta', async () => {
    const { app, token, catalog } = await signedIn();

    const list = await app.request('/admin/catalog/exercises', { headers: auth(token) });
    expect(list.status).toBe(200);
    const listed = (await list.json()) as { version: number; exercises: { id: string }[] };
    expect(listed.version).toBe(CATALOG_SEED_VERSION);
    expect(listed.exercises).toHaveLength(CATALOG_SEED.length);

    const created = await app.request('/admin/catalog/exercises', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({
        name: 'Zercher Squat',
        equipment: 'barbell',
        primaryMuscle: 'quadriceps',
        secondaryMuscles: ['glutes'],
        exerciseType: 'weight-reps',
        assetUrl: null,
      }),
    });
    expect(created.status).toBe(201);
    const row = (await created.json()) as { id: string; catalogVersion: number; isCustom: boolean };
    expect(row.isCustom).toBe(false);
    expect(row.catalogVersion).toBe(CATALOG_SEED_VERSION + 1);

    const patched = await app.request(`/admin/catalog/exercises/${row.id}`, {
      method: 'PATCH',
      headers: auth(token),
      body: JSON.stringify({ name: 'Zercher Squat (paused)' }),
    });
    expect(patched.status).toBe(200);
    expect(((await patched.json()) as { name: string }).name).toBe('Zercher Squat (paused)');

    // The phone-side contract: a delta since the seed version carries the edit.
    const delta = await catalog.deltaSince(CATALOG_SEED_VERSION);
    expect(delta.upserts.map((r) => r.id)).toContain(row.id);
    expect(delta.deletedIds).toEqual([]);

    const deleted = await app.request(`/admin/catalog/exercises/${row.id}`, {
      method: 'DELETE',
      headers: auth(token),
    });
    expect(deleted.status).toBe(200);
    const afterDelete = await catalog.deltaSince(CATALOG_SEED_VERSION);
    expect(afterDelete.deletedIds).toContain(row.id);
    expect(afterDelete.upserts.map((r) => r.id)).not.toContain(row.id);
  });

  it('rejects invalid bodies and unknown ids with contract error codes', async () => {
    const { app, token } = await signedIn();
    const invalid = await app.request('/admin/catalog/exercises', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({ name: '' }),
    });
    expect(invalid.status).toBe(400);
    expect(((await invalid.json()) as { error: { code: string } }).error.code).toBe('VALIDATION');

    const emptyPatch = await app.request(`/admin/catalog/exercises/${CATALOG_SEED[0]!.id}`, {
      method: 'PATCH',
      headers: auth(token),
      body: JSON.stringify({}),
    });
    expect(emptyPatch.status).toBe(400);

    const missing = await app.request('/admin/catalog/exercises/0b6f4a3c-0000-4000-8000-000000000000', {
      method: 'DELETE',
      headers: auth(token),
    });
    expect(missing.status).toBe(404);
    expect(((await missing.json()) as { error: { code: string } }).error.code).toBe('EXERCISE_NOT_FOUND');
  });
});
