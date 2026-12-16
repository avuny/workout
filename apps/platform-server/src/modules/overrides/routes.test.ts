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
import type {
  AdminOverridesResponse,
  EntitlementOverride,
  Entitlements,
  Plan,
} from '@avuny/workout-contracts';
import { createApp } from '../../index';
import type { Deps } from '../../deps';
import { InMemoryAdminAuthRepository } from '../admin-auth/repository';
import { createAdminAuthService } from '../admin-auth/service';
import { createAuditLog } from '../audit/log';
import { createPlanService } from '../plans/service';
import { createOverrideService, OVERRIDE_SEED_VERSION } from './service';

const SEED = { email: 'admin@example.com', password: 'correct horse battery' };
const USER_ID = '01970000-0000-4000-8000-0000000000aa';
const OTHER_USER_ID = '01970000-0000-4000-8000-0000000000bb';
const FUTURE = '2027-01-01T00:00:00.000Z';
const PAST = '2020-01-01T00:00:00.000Z';

function deps(now?: () => Date): Deps {
  const adminAuthRepository = new InMemoryAdminAuthRepository();
  const plans = createPlanService();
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
    plans,
    overrides: createOverrideService({ plans, now }),
  };
}

async function signedIn(now?: () => Date) {
  const d = deps(now);
  await d.adminAuth.seed(SEED);
  const session = await d.adminAuth.signIn(SEED);
  return { ...d, app: createApp(d), token: session.token };
}

function auth(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
}

async function planBySlug(
  app: ReturnType<typeof createApp>,
  token: string,
  slug: string,
): Promise<Plan> {
  const listed = (await (
    await app.request('/admin/plans', { headers: auth(token) })
  ).json()) as { plans: Plan[] };
  return listed.plans.find((plan) => plan.slug === slug)!;
}

describe('admin overrides API boundary (#15 slice 4)', () => {
  it('answers 401 for an anonymous caller and 403 without users:override', async () => {
    const anon = await createApp(deps()).request('/admin/overrides');
    expect(anon.status).toBe(401);
    const app = createApp(deps(), {
      authenticate: async () => ({ userId: 'user-1', permissions: ['plans:write'] }),
    });
    const res = await app.request('/admin/overrides');
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('FORBIDDEN');
    const preview = await app.request(`/admin/overrides/preview/${USER_ID}`);
    expect(preview.status).toBe(403);
  });
});

describe('admin overrides API through the real admin boundary (#15 slice 4)', () => {
  it('grants a plan override, previews it, and bumps the version per mutation', async () => {
    const { app, token, audit } = await signedIn();
    const pro = await planBySlug(app, token, 'pro');

    const before = (await (
      await app.request(`/admin/overrides/preview/${USER_ID}`, { headers: auth(token) })
    ).json()) as Entitlements;
    expect(before.source).toBe('default');
    expect(before.plan).toBe('free');
    expect(before.limits['max-templates']).toBe(3);

    const created = await app.request('/admin/overrides', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({
        userId: USER_ID,
        planId: pro.id,
        limitOverrides: { 'max-templates': 20 },
        expiresAt: FUTURE,
      }),
    });
    expect(created.status).toBe(201);
    const grant = (await created.json()) as EntitlementOverride;
    expect(grant.revokedAt).toBeNull();
    expect(grant.deletedAt).toBeNull();

    // Preview resolves through packages/entitlements: Pro features, the
    // limit override layered on top of Pro's unlimited, expiry carried.
    const preview = (await (
      await app.request(`/admin/overrides/preview/${USER_ID}`, { headers: auth(token) })
    ).json()) as Entitlements;
    expect(preview.source).toBe('override');
    expect(preview.plan).toBe('pro');
    expect(preview.features).toContain('sync');
    expect(preview.limits['max-templates']).toBe(20);
    expect(preview.limits['max-custom-exercises']).toBeNull();
    expect(preview.expiresAt).toBe(FUTURE);
    expect(preview.version).toBe(OVERRIDE_SEED_VERSION + 1);

    // Another user is untouched by the grant.
    const other = (await (
      await app.request(`/admin/overrides/preview/${OTHER_USER_ID}`, { headers: auth(token) })
    ).json()) as Entitlements;
    expect(other.source).toBe('default');

    const listed = (await (
      await app.request(`/admin/overrides?userId=${USER_ID}`, { headers: auth(token) })
    ).json()) as AdminOverridesResponse;
    expect(listed.version).toBe(OVERRIDE_SEED_VERSION + 1);
    expect(listed.overrides.map((override) => override.id)).toEqual([grant.id]);

    const entries = (await audit.list()).entries;
    expect(entries.map((entry) => `${entry.resource}.${entry.action}`)).toEqual([
      'overrides.create',
    ]);
    expect(entries[0]!.resourceId).toBe(grant.id);
  });

  it('refuses a past expiry, an empty grant, an unknown plan and a deactivated plan', async () => {
    const { app, token, audit } = await signedIn();
    const pro = await planBySlug(app, token, 'pro');
    const post = (body: unknown) =>
      app.request('/admin/overrides', {
        method: 'POST',
        headers: auth(token),
        body: JSON.stringify(body),
      });

    expect(
      (await post({ userId: USER_ID, planId: pro.id, limitOverrides: {}, expiresAt: PAST }))
        .status,
    ).toBe(400);
    expect(
      (await post({ userId: USER_ID, planId: null, limitOverrides: {}, expiresAt: FUTURE }))
        .status,
    ).toBe(400);
    expect(
      (
        await post({
          userId: USER_ID,
          planId: '01970000-0000-4000-8000-000000000099',
          limitOverrides: {},
          expiresAt: FUTURE,
        })
      ).status,
    ).toBe(400);
    expect(
      (await post({ userId: 'not-a-uuid', planId: pro.id, limitOverrides: {}, expiresAt: FUTURE }))
        .status,
    ).toBe(400);

    // Deactivate Pro, then granting it conflicts instead of silently
    // falling back to the default at resolution time.
    const deactivate = await app.request(`/admin/plans/${pro.id}`, {
      method: 'DELETE',
      headers: auth(token),
    });
    expect(deactivate.status).toBe(200);
    const refused = await post({
      userId: USER_ID,
      planId: pro.id,
      limitOverrides: {},
      expiresAt: FUTURE,
    });
    expect(refused.status).toBe(409);

    // Only the plan deactivation was audited; refused grants record nothing.
    expect((await audit.list()).entries.map((entry) => entry.resource)).toEqual(['plans']);
  });

  it('edits, then revokes: revoked stops applying, cannot be edited, re-revoke is a no-op', async () => {
    const { app, token } = await signedIn();
    const created = await app.request('/admin/overrides', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({
        userId: USER_ID,
        planId: null,
        limitOverrides: { 'max-templates': 9 },
        expiresAt: FUTURE,
      }),
    });
    const grant = (await created.json()) as EntitlementOverride;

    const patched = await app.request(`/admin/overrides/${grant.id}`, {
      method: 'PATCH',
      headers: auth(token),
      body: JSON.stringify({ limitOverrides: { 'max-templates': 12 } }),
    });
    expect(patched.status).toBe(200);
    const preview = (await (
      await app.request(`/admin/overrides/preview/${USER_ID}`, { headers: auth(token) })
    ).json()) as Entitlements;
    expect(preview.plan).toBe('free');
    expect(preview.limits['max-templates']).toBe(12);
    expect(preview.limits['max-exercises-per-workout']).toBe(10);

    // Emptying the grant by edit is refused, as is an empty patch.
    expect(
      (
        await app.request(`/admin/overrides/${grant.id}`, {
          method: 'PATCH',
          headers: auth(token),
          body: JSON.stringify({ limitOverrides: {} }),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await app.request(`/admin/overrides/${grant.id}`, {
          method: 'PATCH',
          headers: auth(token),
          body: JSON.stringify({}),
        })
      ).status,
    ).toBe(400);

    const revoked = await app.request(`/admin/overrides/${grant.id}`, {
      method: 'DELETE',
      headers: auth(token),
    });
    expect(revoked.status).toBe(200);
    const tombstoned = (await revoked.json()) as EntitlementOverride;
    expect(tombstoned.revokedAt).not.toBeNull();
    expect(tombstoned.deletedAt).toBe(tombstoned.revokedAt);

    const after = (await (
      await app.request(`/admin/overrides/preview/${USER_ID}`, { headers: auth(token) })
    ).json()) as Entitlements;
    expect(after.source).toBe('default');
    expect(after.limits['max-templates']).toBe(3);

    expect(
      (
        await app.request(`/admin/overrides/${grant.id}`, {
          method: 'PATCH',
          headers: auth(token),
          body: JSON.stringify({ expiresAt: FUTURE }),
        })
      ).status,
    ).toBe(409);

    const again = await app.request(`/admin/overrides/${grant.id}`, {
      method: 'DELETE',
      headers: auth(token),
    });
    expect(again.status).toBe(200);
    const listed = (await (
      await app.request('/admin/overrides', { headers: auth(token) })
    ).json()) as AdminOverridesResponse;
    // Create + patch + revoke bumped; the no-op re-revoke did not.
    expect(listed.version).toBe(OVERRIDE_SEED_VERSION + 3);
  });

  it('latest active grant wins in preview, even in the same millisecond; unknown ids 404 without audit entries', async () => {
    // Frozen clock: both grants are created at the same wall-clock instant,
    // so only the strictly-increasing createdAt guard can make the second
    // grant win deterministically instead of the random-id tiebreak.
    const { app, token, audit } = await signedIn(() => new Date('2026-12-15T12:00:00.000Z'));
    const post = (limit: number) =>
      app.request('/admin/overrides', {
        method: 'POST',
        headers: auth(token),
        body: JSON.stringify({
          userId: USER_ID,
          planId: null,
          limitOverrides: { 'max-templates': limit },
          expiresAt: FUTURE,
        }),
      });
    const firstRes = await post(7);
    expect(firstRes.status).toBe(201);
    const first = (await firstRes.json()) as EntitlementOverride;
    const secondRes = await post(8);
    expect(secondRes.status).toBe(201);
    const second = (await secondRes.json()) as EntitlementOverride;
    expect(second.createdAt > first.createdAt).toBe(true);

    const preview = (await (
      await app.request(`/admin/overrides/preview/${USER_ID}`, { headers: auth(token) })
    ).json()) as Entitlements;
    expect(preview.limits['max-templates']).toBe(8);

    const missing = await app.request(
      '/admin/overrides/01970000-0000-4000-8000-000000000099',
      { method: 'DELETE', headers: auth(token) },
    );
    expect(missing.status).toBe(404);
    expect((await audit.list()).entries).toHaveLength(2);
  });
});
