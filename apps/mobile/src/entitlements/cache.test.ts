import type { Entitlements } from '@avuny/workout-contracts';
import { describe, expect, it } from 'vitest';
import {
  defaultEntitlements,
  ENTITLEMENT_GRACE_MS,
  resolveEffectiveEntitlements,
  type CachedEntitlements,
} from './cache';
import { assertCanCreate, checkCreation, EntitlementLimitError } from './enforcement';
import { upgradePromptAr } from '@avuny/workout-contracts';
import { upgradePromptEn } from '@avuny/workout-contracts';

const NOW = new Date('2026-12-15T12:00:00.000Z');
const OWNER = '01900000-0000-4000-8000-000000000099';

const pro = (patch: Partial<Entitlements> = {}): Entitlements => ({
  plan: 'pro',
  planId: '01900000-0000-4000-8000-0000000000aa',
  features: ['sync', 'charts', 'ai-plan'],
  limits: {
    'max-templates': null,
    'max-exercises-per-workout': null,
    'max-custom-exercises': null,
  },
  expiresAt: null,
  version: 7,
  issuedAt: NOW.toISOString(),
  source: 'override',
  ...patch,
});

const cached = (patch: Partial<CachedEntitlements> = {}): CachedEntitlements => ({
  entitlements: pro(),
  ownerUserId: OWNER,
  fetchedAt: NOW.toISOString(),
  etag: '"v7"',
  ...patch,
});

describe('entitlement cache policy (#15 slice 3)', () => {
  it('guest with no cache gets the seeded default limits', () => {
    const effective = resolveEffectiveEntitlements(null, null, NOW);
    expect(effective.reason).toBe('no-cache');
    expect(effective.entitlements.source).toBe('guest');
    expect(effective.entitlements.features).toEqual([]);
    expect(effective.entitlements.limits).toEqual({
      'max-templates': 3,
      'max-exercises-per-workout': 10,
      'max-custom-exercises': 5,
    });
  });

  it('cached payload applies within the 7-day offline grace', () => {
    const at = new Date(NOW.getTime() + ENTITLEMENT_GRACE_MS);
    const effective = resolveEffectiveEntitlements(cached(), OWNER, at);
    expect(effective.reason).toBe('cache');
    expect(effective.entitlements.limits['max-templates']).toBeNull();
  });

  it('past grace falls back to guest/default, never a lockout', () => {
    const at = new Date(NOW.getTime() + ENTITLEMENT_GRACE_MS + 1);
    const effective = resolveEffectiveEntitlements(cached(), OWNER, at);
    expect(effective.reason).toBe('past-grace');
    expect(effective.entitlements.limits).toEqual(
      defaultEntitlements(at).limits,
    );
    // Existing over-limit data is untouched by the fallback; only
    // new creation beyond the default cap is blocked.
    expect(
      checkCreation(effective.entitlements, 'max-templates', 9).allowed,
    ).toBe(false);
    expect(
      checkCreation(effective.entitlements, 'max-templates', 2).allowed,
    ).toBe(true);
  });

  it('expired override falls back even inside grace', () => {
    const effective = resolveEffectiveEntitlements(
      cached({
        entitlements: pro({ expiresAt: '2026-12-15T11:59:59.000Z' }),
      }),
      OWNER,
      NOW,
    );
    expect(effective.reason).toBe('expired');
    expect(effective.entitlements.limits['max-custom-exercises']).toBe(5);
  });

  it("another owner's cache never leaks to guest or a different user", () => {
    for (const owner of [null, 'someone-else']) {
      const effective = resolveEffectiveEntitlements(cached(), owner, NOW);
      expect(effective.reason).toBe('owner-mismatch');
      expect(effective.entitlements.features).toEqual([]);
    }
  });

  it('null limit is unlimited; cap boundary blocks only the next item', () => {
    expect(checkCreation(pro(), 'max-templates', 10_000).allowed).toBe(true);
    const free = defaultEntitlements(NOW);
    expect(checkCreation(free, 'max-exercises-per-workout', 9).allowed).toBe(true);
    const blocked = checkCreation(free, 'max-exercises-per-workout', 10);
    expect(blocked).toEqual({
      allowed: false,
      code: 'LIMIT_EXCEEDED',
      limit: 'max-exercises-per-workout',
      cap: 10,
      count: 10,
    });
    expect(() => assertCanCreate(free, 'max-custom-exercises', 5)).toThrow(
      EntitlementLimitError,
    );
    expect(() => assertCanCreate(pro(), 'max-custom-exercises', 5)).not.toThrow();
  });

  it('upgrade prompt copy has en/ar parity for every limit', () => {
    expect(Object.keys(upgradePromptAr).sort()).toEqual(
      Object.keys(upgradePromptEn).sort(),
    );
    for (const copy of Object.values(upgradePromptEn)) {
      expect(copy.body(3)).toContain('Upgrade');
      expect(copy.body(3)).toContain('3');
    }
  });
});
