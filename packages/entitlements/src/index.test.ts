import { describe, expect, it } from 'vitest';
import type { EntitlementOverride, Plan } from '@avuny/workout-contracts';
import { checkFeature, checkLimit, resolveEntitlements, withinLimit } from './index';

const NOW = new Date('2026-12-15T12:00:00.000Z');

const free: Plan = {
  id: '11111111-1111-4111-8111-111111111111',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  deletedAt: null,
  slug: 'free',
  name: 'Free',
  description: null,
  isDefault: true,
  isActive: true,
  sortOrder: 0,
  features: [],
  limits: { 'max-templates': 3, 'max-exercises-per-workout': 10, 'max-custom-exercises': 5 },
};

const pro: Plan = {
  ...free,
  id: '22222222-2222-4222-8222-222222222222',
  slug: 'pro',
  name: 'Pro',
  isDefault: false,
  sortOrder: 1,
  features: ['sync', 'charts', 'ai-plan'],
  limits: {
    'max-templates': null,
    'max-exercises-per-workout': null,
    'max-custom-exercises': null,
  },
};

const override = (patch: Partial<EntitlementOverride>): EntitlementOverride => ({
  id: '33333333-3333-4333-8333-333333333333',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
  deletedAt: null,
  userId: '44444444-4444-4444-8444-444444444444',
  planId: pro.id,
  limitOverrides: {},
  expiresAt: '2027-01-10T00:00:00.000Z',
  revokedAt: null,
  ...patch,
});

const resolve = (patch: Partial<Parameters<typeof resolveEntitlements>[0]> = {}) =>
  resolveEntitlements({
    defaultPlan: free,
    plansById: new Map([
      [free.id, free],
      [pro.id, pro],
    ]),
    overrides: [],
    isGuest: false,
    version: 7,
    now: NOW,
    ...patch,
  });

describe('resolveEntitlements', () => {
  it('guests get the default plan, ignoring overrides', () => {
    const e = resolve({ isGuest: true, overrides: [override({})] });
    expect(e.source).toBe('guest');
    expect(e.limits['max-templates']).toBe(3);
    expect(e.features).toEqual([]);
    expect(e.version).toBe(7);
  });

  it('signed-in without an override gets the default plan', () => {
    expect(resolve().source).toBe('default');
  });

  it('an active override grants its plan with limit overrides layered on top', () => {
    const e = resolve({
      overrides: [override({ limitOverrides: { 'max-custom-exercises': 20 } })],
    });
    expect(e.source).toBe('override');
    expect(e.plan).toBe('pro');
    expect(e.features).toContain('sync');
    expect(e.limits['max-templates']).toBeNull();
    expect(e.limits['max-custom-exercises']).toBe(20);
    expect(e.expiresAt).toBe('2027-01-10T00:00:00.000Z');
  });

  it('expired and revoked overrides stop applying at read time', () => {
    expect(resolve({ overrides: [override({ expiresAt: '2026-12-15T11:59:59.000Z' })] }).source).toBe('default');
    expect(resolve({ overrides: [override({ revokedAt: '2026-12-14T00:00:00.000Z' })] }).source).toBe('default');
  });

  it('the latest active override wins', () => {
    const e = resolve({
      overrides: [
        override({ limitOverrides: { 'max-templates': 9 } }),
        override({
          id: '55555555-5555-4555-8555-555555555555',
          createdAt: '2026-12-12T00:00:00.000Z',
          planId: null,
          limitOverrides: { 'max-templates': 4 },
        }),
      ],
    });
    expect(e.plan).toBe('free');
    expect(e.limits['max-templates']).toBe(4);
  });

  it('identical createdAt overrides tie-break deterministically, order-independent', () => {
    const a = override({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      planId: null,
      limitOverrides: { 'max-templates': 4 },
    });
    const b = override({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      planId: null,
      limitOverrides: { 'max-templates': 9 },
    });
    // Same createdAt/updatedAt: the greater id wins either way round.
    expect(resolve({ overrides: [a, b] }).limits['max-templates']).toBe(9);
    expect(resolve({ overrides: [b, a] }).limits['max-templates']).toBe(9);
    // A later updatedAt beats the id tiebreak.
    const aTouched = { ...a, updatedAt: '2026-12-11T00:00:00.000Z' };
    expect(resolve({ overrides: [aTouched, b] }).limits['max-templates']).toBe(4);
  });

  it('an override granting a deactivated plan falls back to the default plan', () => {
    const inactivePro = { ...pro, isActive: false };
    const e = resolve({
      plansById: new Map([[pro.id, inactivePro]]),
      overrides: [override({})],
    });
    expect(e.plan).toBe('free');
    expect(e.source).toBe('override');
  });
});

describe('guards', () => {
  it('checkLimit blocks at the cap and never blocks unlimited', () => {
    const e = resolve();
    expect(checkLimit(e, 'max-templates', 2)).toEqual({ allowed: true });
    expect(checkLimit(e, 'max-templates', 3)).toEqual({
      allowed: false,
      code: 'LIMIT_EXCEEDED',
      limit: 'max-templates',
      cap: 3,
      count: 3,
    });
    const unlimited = resolve({ overrides: [override({})] });
    expect(withinLimit(unlimited, 'max-templates', 10_000)).toBe(true);
    expect(checkLimit(unlimited, 'max-templates', 10_000)).toEqual({ allowed: true });
  });

  it('checkFeature reports FEATURE_NOT_ENABLED', () => {
    expect(checkFeature(resolve(), 'sync')).toEqual({
      allowed: false,
      code: 'FEATURE_NOT_ENABLED',
      feature: 'sync',
    });
    expect(checkFeature(resolve({ overrides: [override({})] }), 'sync')).toEqual({
      allowed: true,
    });
  });
});
