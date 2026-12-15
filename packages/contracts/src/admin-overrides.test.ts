import { describe, expect, it } from 'vitest';
import {
  adminOverridesResponseSchema,
  createOverrideRequestSchema,
  updateOverrideRequestSchema,
} from './admin-overrides';

const USER_ID = '01970000-0000-4000-8000-0000000000aa';
const PLAN_ID = '01970000-0000-4000-8000-000000000002';
const EXPIRES_AT = '2027-01-01T00:00:00.000Z';

describe('admin override contracts (#15 slice 4)', () => {
  it('accepts a plan grant, a limits-only grant, and both together', () => {
    expect(
      createOverrideRequestSchema.parse({
        userId: USER_ID,
        planId: PLAN_ID,
        limitOverrides: {},
        expiresAt: EXPIRES_AT,
      }).planId,
    ).toBe(PLAN_ID);
    expect(
      createOverrideRequestSchema.parse({
        userId: USER_ID,
        planId: null,
        limitOverrides: { 'max-templates': null },
        expiresAt: EXPIRES_AT,
      }).limitOverrides,
    ).toEqual({ 'max-templates': null });
  });

  it('refuses an empty grant, a missing expiry and unknown limit keys', () => {
    expect(() =>
      createOverrideRequestSchema.parse({
        userId: USER_ID,
        planId: null,
        limitOverrides: {},
        expiresAt: EXPIRES_AT,
      }),
    ).toThrow();
    expect(() =>
      createOverrideRequestSchema.parse({ userId: USER_ID, planId: PLAN_ID, limitOverrides: {} }),
    ).toThrow();
    expect(() =>
      createOverrideRequestSchema.parse({
        userId: USER_ID,
        planId: null,
        limitOverrides: { 'max-routines': 3 },
        expiresAt: EXPIRES_AT,
      }),
    ).toThrow();
  });

  it('refuses an empty update and keeps userId out of the update shape', () => {
    expect(() => updateOverrideRequestSchema.parse({})).toThrow();
    const parsed = updateOverrideRequestSchema.parse({
      userId: USER_ID,
      expiresAt: EXPIRES_AT,
    }) as Record<string, unknown>;
    expect(parsed.userId).toBeUndefined();
    expect(parsed.expiresAt).toBe(EXPIRES_AT);
  });

  it('parses the versioned list response', () => {
    const parsed = adminOverridesResponseSchema.parse({
      version: 2,
      overrides: [
        {
          id: '01970000-0000-4000-8000-0000000000cc',
          createdAt: '2026-12-15T00:00:00.000Z',
          updatedAt: '2026-12-15T00:00:00.000Z',
          deletedAt: null,
          userId: USER_ID,
          planId: PLAN_ID,
          limitOverrides: {},
          expiresAt: EXPIRES_AT,
          revokedAt: null,
        },
      ],
    });
    expect(parsed.overrides).toHaveLength(1);
  });
});
