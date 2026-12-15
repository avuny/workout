import { describe, expect, it } from 'vitest';
import {
  entitlementOverrideSchema,
  entitlementsSchema,
  limitSchema,
  planSchema,
} from './entitlements';

const plan = {
  id: '11111111-1111-4111-8111-111111111111',
  createdAt: '2026-12-15T00:00:00.000Z',
  updatedAt: '2026-12-15T00:00:00.000Z',
  deletedAt: null,
  slug: 'free',
  name: 'Free',
  description: null,
  isDefault: true,
  isActive: true,
  sortOrder: 0,
  features: [],
  limits: {
    'max-templates': 3,
    'max-exercises-per-workout': 10,
    'max-custom-exercises': 5,
  },
};

describe('entitlements contracts', () => {
  it('names the entitlement limit max-templates', () => {
    expect(limitSchema.parse('max-templates')).toBe('max-templates');
  });

  it('accepts a plan with null (unlimited) limits', () => {
    const parsed = planSchema.parse({
      ...plan,
      slug: 'pro',
      isDefault: false,
      features: ['sync', 'charts', 'ai-plan'],
      limits: {
        'max-templates': null,
        'max-exercises-per-workout': null,
        'max-custom-exercises': null,
      },
    });
    expect(parsed.limits['max-templates']).toBeNull();
  });

  it('rejects duplicate features and incomplete limits', () => {
    expect(planSchema.safeParse({ ...plan, features: ['sync', 'sync'] }).success).toBe(false);
    expect(
      planSchema.safeParse({ ...plan, limits: { 'max-templates': 3 } }).success,
    ).toBe(false);
    expect(
      planSchema.safeParse({
        ...plan,
        limits: { ...plan.limits, 'max-templates': -1 },
      }).success,
    ).toBe(false);
  });

  it('accepts an override with partial limit overrides', () => {
    const parsed = entitlementOverrideSchema.parse({
      id: '22222222-2222-4222-8222-222222222222',
      createdAt: '2026-12-15T00:00:00.000Z',
      updatedAt: '2026-12-15T00:00:00.000Z',
      deletedAt: null,
      userId: '33333333-3333-4333-8333-333333333333',
      planId: null,
      limitOverrides: { 'max-templates': null },
      expiresAt: '2027-01-15T00:00:00.000Z',
      revokedAt: null,
    });
    expect(parsed.limitOverrides).toEqual({ 'max-templates': null });
  });

  it('accepts the effective entitlements payload', () => {
    const parsed = entitlementsSchema.parse({
      plan: 'free',
      planId: plan.id,
      features: [],
      limits: plan.limits,
      expiresAt: null,
      version: 1,
      issuedAt: '2026-12-15T00:00:00.000Z',
      source: 'guest',
    });
    expect(parsed.source).toBe('guest');
  });
});
