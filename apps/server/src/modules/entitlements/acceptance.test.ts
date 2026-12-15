import { describe, expect, it } from 'vitest';
import { InMemoryPlansRepository } from '@avuny/workout-db';
import type { Entitlements } from '@avuny/workout-contracts';
import { createDeps } from '../../deps';
import { createApp } from '../../index';
import { PlansEntitlementsRepository } from './repository';
import { createEntitlementsService, LimitExceededError } from './service';

/**
 * Epic acceptance chain (#15, Slice 7): one run over the real
 * components, no mocks of anything under test. The shared
 * `PlansRepository` (packages/db; in-memory implementation, the
 * established dev/test binding — production binds the Drizzle one
 * over the same port) is written the way platform admin writes it
 * (`savePlans` / `saveOverride`), read back through the production
 * adapter (`PlansEntitlementsRepository`) into the real entitlements
 * service, served over the real `GET /entitlements` route, and
 * enforced by the real `assertWithinLimit` guard. The only test
 * doubles are the established ones: a mutable clock and the stub
 * session the route tests already use, plus a plain array standing
 * in for the user's existing templates (there is no server write
 * route for templates yet — the guard's binding point is the #16
 * sync push endpoint, so "creation" here is guard-then-append,
 * exactly the order that endpoint must follow).
 *
 * Chain: admin sets the Free `max-templates` limit → effective
 * entitlements resolve to it → over-limit creation is refused
 * (`LIMIT_EXCEEDED`/403) → admin grants a per-user override →
 * creation is allowed up to the raised cap → the override expires
 * → creation is refused again and the existing templates are
 * untouched.
 */
const USER_ID = '44444444-4444-4444-8444-444444444444';

describe('plans/entitlements epic acceptance chain', () => {
  it('admin limit → refused → override → allowed to raised cap → expiry → refused, data intact', async () => {
    // Shared plans store, seeded like a freshly migrated database
    // (Free default, `max-templates: 3`, config version 1).
    const plans = new InMemoryPlansRepository();
    let now = new Date('2026-12-15T12:00:00.000Z');
    const service = createEntitlementsService({
      repository: new PlansEntitlementsRepository(plans),
      now: () => now,
    });
    const deps = createDeps({ APP_ENV: 'test' });
    const app = createApp({
      ...deps,
      entitlements: service,
      authService: {
        ...deps.authService,
        authenticate: async (token: string) =>
          token === 'good'
            ? ({ user: { id: USER_ID }, session: {}, permissions: [] } as never)
            : null,
      },
    });
    const headers = { authorization: 'Bearer good' };
    const getEntitlements = async (): Promise<Entitlements> => {
      const res = await app.request('/entitlements', { headers });
      expect(res.status).toBe(200);
      return (await res.json()) as Entitlements;
    };

    // The user's existing templates; creation is guard-then-append.
    const templates = ['push-day', 'pull-day'];
    const createTemplate = async (name: string): Promise<void> => {
      await service.assertWithinLimit(
        USER_ID,
        'max-templates',
        templates.length,
      );
      templates.push(name);
    };
    const refusal = async (name: string): Promise<LimitExceededError> => {
      const error = await createTemplate(name).then(
        () => null,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(LimitExceededError);
      return error as LimitExceededError;
    };

    // 1. Admin sets the Free `max-templates` limit to 2 through the
    //    shared repository; the config version bumps once.
    const seeded = await plans.listPlans();
    const free = seeded.find((p) => p.isDefault)!;
    expect(free.limits['max-templates']).toBe(3);
    const versionAfterLimit = await plans.savePlans([
      {
        ...free,
        updatedAt: now.toISOString(),
        limits: { ...free.limits, 'max-templates': 2 },
      },
    ]);
    expect(versionAfterLimit).toBe(2);

    // 2. Effective entitlements resolve through GET /entitlements to
    //    the admin-set limit, carrying the bumped version.
    const capped = await getEntitlements();
    expect(capped.source).toBe('default');
    expect(capped.plan).toBe('free');
    expect(capped.limits['max-templates']).toBe(2);
    expect(capped.version).toBe(2);

    // 3. At the cap, creation is refused with the typed error and
    //    the existing templates are untouched.
    const firstRefusal = await refusal('leg-day');
    expect(firstRefusal.code).toBe('LIMIT_EXCEEDED');
    expect(firstRefusal.status).toBe(403);
    expect(firstRefusal.toErrorBody()).toEqual({
      error: {
        code: 'LIMIT_EXCEEDED',
        message: 'Limit exceeded: max-templates allows 2, already at 2.',
        limit: 'max-templates',
        cap: 2,
        count: 2,
      },
    });
    expect(templates).toEqual(['push-day', 'pull-day']);

    // 4. Admin grants a per-user override raising the cap to 4,
    //    expiring in a week, through the same repository.
    const expiresAt = '2026-12-22T12:00:00.000Z';
    const versionAfterGrant = await plans.saveOverride({
      id: '33333333-3333-4333-8333-333333333333',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      deletedAt: null,
      userId: USER_ID,
      planId: null,
      limitOverrides: { 'max-templates': 4 },
      expiresAt,
      revokedAt: null,
    });
    expect(versionAfterGrant).toBe(3);

    const raised = await getEntitlements();
    expect(raised.source).toBe('override');
    expect(raised.limits['max-templates']).toBe(4);
    expect(raised.expiresAt).toBe(expiresAt);
    expect(raised.version).toBe(3);

    // 5. Creation is allowed up to the raised cap, then refused
    //    again at exactly that cap.
    await createTemplate('leg-day');
    await createTemplate('upper-day');
    expect(templates).toEqual(['push-day', 'pull-day', 'leg-day', 'upper-day']);
    const capRefusal = await refusal('full-body');
    expect(capRefusal.code).toBe('LIMIT_EXCEEDED');
    expect(capRefusal.cap).toBe(4);
    expect(capRefusal.count).toBe(4);
    expect(templates).toHaveLength(4);

    // 6. The override expires (clock moves past `expiresAt`; expiry
    //    is read-time, so no write and no version bump). Effective
    //    entitlements fall back to the admin-set Free limit.
    now = new Date('2026-12-22T12:00:01.000Z');
    const expired = await getEntitlements();
    expect(expired.source).toBe('default');
    expect(expired.limits['max-templates']).toBe(2);
    expect(expired.expiresAt).toBeNull();
    expect(expired.version).toBe(3);

    // 7. Creation is refused again — now over the Free cap — and
    //    every existing template survives intact and readable.
    const expiryRefusal = await refusal('full-body');
    expect(expiryRefusal.code).toBe('LIMIT_EXCEEDED');
    expect(expiryRefusal.status).toBe(403);
    expect(expiryRefusal.cap).toBe(2);
    expect(expiryRefusal.count).toBe(4);
    expect(templates).toEqual(['push-day', 'pull-day', 'leg-day', 'upper-day']);
  });
});
