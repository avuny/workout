import { describe, expect, it } from 'vitest';
import {
  InMemoryCatalogRepository,
  CATALOG_SEED,
  CATALOG_SEED_VERSION,
  createCatalogService,
} from '@avuny/workout-catalog';
import {
  InMemorySlideImageStorage,
  InMemorySlideRepository,
  createSlideService,
} from '@avuny/workout-slides';
import type { AdminPlansResponse, Plan } from '@avuny/workout-contracts';
import { createApp } from '../../index';
import type { Deps } from '../../deps';
import { InMemoryAdminAuthRepository } from '../admin-auth/repository';
import { createAdminAuthService } from '../admin-auth/service';
import { createAuditLog } from '../audit/log';
import { createPlanService, PLAN_SEED_VERSION } from './service';
import { createOverrideService } from '../overrides/service';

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
    catalog: createCatalogService({
      repository: new InMemoryCatalogRepository(CATALOG_SEED, CATALOG_SEED_VERSION),
    }),
    audit: createAuditLog(),
    plans: createPlanService(),
    overrides: createOverrideService({ plans: createPlanService() }),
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

const TEAM = {
  slug: 'team',
  name: 'Team',
  description: null,
  isDefault: false,
  sortOrder: 2,
  features: ['sync'],
  limits: { 'max-templates': 20, 'max-exercises-per-workout': null, 'max-custom-exercises': 50 },
};

describe('admin plans API boundary (#27)', () => {
  it('answers 401 for an anonymous caller and 403 without plans:write', async () => {
    const anon = await createApp(deps()).request('/admin/plans');
    expect(anon.status).toBe(401);
    const app = createApp(deps(), {
      authenticate: async () => ({ userId: 'user-1', permissions: ['slides:write'] }),
    });
    const res = await app.request('/admin/plans');
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('FORBIDDEN');
  });
});

describe('admin plans API through the real admin boundary (#27)', () => {
  it('lists the seeded Free/Pro plans at the seed version', async () => {
    const { app, token } = await signedIn();
    const res = await app.request('/admin/plans', { headers: auth(token) });
    expect(res.status).toBe(200);
    const listed = (await res.json()) as AdminPlansResponse;
    expect(listed.version).toBe(PLAN_SEED_VERSION);
    expect(listed.plans.map((plan) => plan.slug)).toEqual(['free', 'pro']);
    const free = listed.plans[0]!;
    expect(free.isDefault).toBe(true);
    expect(free.limits).toEqual({
      'max-templates': 3,
      'max-exercises-per-workout': 10,
      'max-custom-exercises': 5,
    });
    expect(listed.plans[1]!.limits['max-templates']).toBeNull();
  });

  it('creates, edits limits, and bumps the version on every mutation', async () => {
    const { app, token, audit } = await signedIn();

    const created = await app.request('/admin/plans', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify(TEAM),
    });
    expect(created.status).toBe(201);
    const team = (await created.json()) as Plan;
    expect(team.isActive).toBe(true);

    const duplicate = await app.request('/admin/plans', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify(TEAM),
    });
    expect(duplicate.status).toBe(409);
    expect(((await duplicate.json()) as { error: { code: string } }).error.code).toBe('CONFLICT');

    const patched = await app.request(`/admin/plans/${team.id}`, {
      method: 'PATCH',
      headers: auth(token),
      body: JSON.stringify({
        limits: { 'max-templates': null, 'max-exercises-per-workout': null, 'max-custom-exercises': null },
      }),
    });
    expect(patched.status).toBe(200);
    expect(((await patched.json()) as Plan).limits['max-templates']).toBeNull();

    const listed = (await (
      await app.request('/admin/plans', { headers: auth(token) })
    ).json()) as AdminPlansResponse;
    expect(listed.version).toBe(PLAN_SEED_VERSION + 2);
    expect(listed.plans).toHaveLength(3);

    // The write side records itself: create + patch, nothing for the 409.
    const entries = (await audit.list()).entries;
    expect(entries.map((entry) => `${entry.resource}.${entry.action}`)).toEqual(['plans.update', 'plans.create']);
    expect(entries[1]!.resourceId).toBe(team.id);
  });

  it('keeps exactly one active default: promotion demotes, default cannot deactivate', async () => {
    const { app, token } = await signedIn();
    const listed = (await (
      await app.request('/admin/plans', { headers: auth(token) })
    ).json()) as AdminPlansResponse;
    const [free, pro] = listed.plans as [Plan, Plan];

    const deactivateDefault = await app.request(`/admin/plans/${free.id}`, {
      method: 'DELETE',
      headers: auth(token),
    });
    expect(deactivateDefault.status).toBe(409);

    const patchDeactivateDefault = await app.request(`/admin/plans/${free.id}`, {
      method: 'PATCH',
      headers: auth(token),
      body: JSON.stringify({ isActive: false }),
    });
    expect(patchDeactivateDefault.status).toBe(409);

    const undefault = await app.request(`/admin/plans/${free.id}`, {
      method: 'PATCH',
      headers: auth(token),
      body: JSON.stringify({ isDefault: false }),
    });
    expect(undefault.status).toBe(409);

    const promote = await app.request(`/admin/plans/${pro.id}`, {
      method: 'PATCH',
      headers: auth(token),
      body: JSON.stringify({ isDefault: true }),
    });
    expect(promote.status).toBe(200);

    const after = (await (
      await app.request('/admin/plans', { headers: auth(token) })
    ).json()) as AdminPlansResponse;
    expect(after.plans.filter((plan) => plan.isDefault).map((plan) => plan.slug)).toEqual(['pro']);

    // Now Free can be deactivated; the tombstone is set and re-delete is a no-op.
    const deleted = await app.request(`/admin/plans/${free.id}`, {
      method: 'DELETE',
      headers: auth(token),
    });
    expect(deleted.status).toBe(200);
    const tombstoned = (await deleted.json()) as Plan;
    expect(tombstoned.isActive).toBe(false);
    expect(tombstoned.deletedAt).not.toBeNull();
  });

  it('refuses invalid payloads and unknown ids without recording audit entries', async () => {
    const { app, token, audit } = await signedIn();

    const invalid = await app.request('/admin/plans', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({ ...TEAM, slug: 'Not A Slug', limits: { 'max-templates': -1 } }),
    });
    expect(invalid.status).toBe(400);

    const missing = await app.request('/admin/plans/00000000-0000-4000-8000-000000000099', {
      method: 'PATCH',
      headers: auth(token),
      body: JSON.stringify({ name: 'Ghost' }),
    });
    expect(missing.status).toBe(404);

    expect((await audit.list()).entries).toEqual([]);
  });
});
