import { describe, expect, it } from 'vitest';
import type { EntitlementOverride } from '@avuny/workout-contracts';
import {
  ENTITLEMENTS_SEED_PLANS,
  InMemoryEntitlementsRepository,
} from './repository';
import {
  createEntitlementsService,
  LimitExceededError,
  type EntitlementsService,
} from './service';

/**
 * Server-side over-limit write guard (#15 slice 7). Seed plans:
 * Free (default) `max-templates: 3`, `max-custom-exercises: 5`;
 * Pro limits all `null` (unlimited). There is no server write route
 * yet — the future sync push endpoint (#16) is the binding point —
 * so these tests prove the guard a route will call, not a live
 * rejection of a real write.
 */
const USER_ID = '44444444-4444-4444-8444-444444444444';
const NOW = new Date('2026-12-15T12:00:00.000Z');

function service(overrides: EntitlementOverride[] = []): EntitlementsService {
  return createEntitlementsService({
    repository: new InMemoryEntitlementsRepository(undefined, overrides),
    now: () => NOW,
  });
}

const override = (patch: Partial<EntitlementOverride> = {}): EntitlementOverride => ({
  id: '33333333-3333-4333-8333-333333333333',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
  deletedAt: null,
  userId: USER_ID,
  planId: ENTITLEMENTS_SEED_PLANS[1]!.id,
  limitOverrides: {},
  expiresAt: '2027-01-10T00:00:00.000Z',
  revokedAt: null,
  ...patch,
});

describe('assertWithinLimit', () => {
  it('allows a write below the cap', async () => {
    await expect(
      service().assertWithinLimit(USER_ID, 'max-templates', 2),
    ).resolves.toBeUndefined();
    await expect(
      service().assertWithinLimit(USER_ID, 'max-custom-exercises', 0),
    ).resolves.toBeUndefined();
  });

  it('rejects at the cap with the exact typed error and error body', async () => {
    const error = await service()
      .assertWithinLimit(USER_ID, 'max-templates', 3)
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(LimitExceededError);
    const limitError = error as LimitExceededError;
    expect(limitError.code).toBe('LIMIT_EXCEEDED');
    expect(limitError.status).toBe(403);
    expect(limitError.limit).toBe('max-templates');
    expect(limitError.cap).toBe(3);
    expect(limitError.count).toBe(3);
    expect(limitError.toErrorBody()).toEqual({
      error: {
        code: 'LIMIT_EXCEEDED',
        message: 'Limit exceeded: max-templates allows 3, already at 3.',
        limit: 'max-templates',
        cap: 3,
        count: 3,
      },
    });
    // Over the cap (e.g. after a downgrade) is rejected the same way.
    await expect(
      service().assertWithinLimit(USER_ID, 'max-templates', 7),
    ).rejects.toMatchObject({ code: 'LIMIT_EXCEEDED', cap: 3, count: 7 });
  });

  it('null cap is unlimited, even at a large count', async () => {
    await expect(
      service([override()]).assertWithinLimit(USER_ID, 'max-templates', 10_000),
    ).resolves.toBeUndefined();
  });

  it('an override-raised limit is honoured up to the raised cap', async () => {
    const raised = service([
      override({ planId: null, limitOverrides: { 'max-templates': 10 } }),
    ]);
    await expect(
      raised.assertWithinLimit(USER_ID, 'max-templates', 9),
    ).resolves.toBeUndefined();
    await expect(
      raised.assertWithinLimit(USER_ID, 'max-templates', 10),
    ).rejects.toMatchObject({ code: 'LIMIT_EXCEEDED', cap: 10, count: 10 });
  });

  it('an expired override is not honoured', async () => {
    const expired = service([override({ expiresAt: '2026-12-15T11:59:59.000Z' })]);
    await expect(
      expired.assertWithinLimit(USER_ID, 'max-templates', 3),
    ).rejects.toMatchObject({ code: 'LIMIT_EXCEEDED', cap: 3, count: 3 });
  });

  it('a revoked override is not honoured', async () => {
    const revoked = service([override({ revokedAt: '2026-12-14T00:00:00.000Z' })]);
    await expect(
      revoked.assertWithinLimit(USER_ID, 'max-templates', 3),
    ).rejects.toMatchObject({ code: 'LIMIT_EXCEEDED', cap: 3, count: 3 });
  });

  it('guests resolve to the default plan cap', async () => {
    await expect(
      service().assertWithinLimit(null, 'max-templates', 2),
    ).resolves.toBeUndefined();
    await expect(
      service().assertWithinLimit(null, 'max-templates', 3),
    ).rejects.toMatchObject({ code: 'LIMIT_EXCEEDED', cap: 3, count: 3 });
  });

  it('a nonsensical count fails loud instead of slipping under the cap', async () => {
    await expect(
      service().assertWithinLimit(USER_ID, 'max-templates', -1),
    ).rejects.toBeInstanceOf(RangeError);
    await expect(
      service().assertWithinLimit(USER_ID, 'max-templates', Number.NaN),
    ).rejects.toBeInstanceOf(RangeError);
  });
});
