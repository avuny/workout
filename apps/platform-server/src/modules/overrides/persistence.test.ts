import { InMemoryPlansRepository, PLAN_SEED_VERSION } from '@avuny/workout-db';
import { describe, expect, it } from 'vitest';
import { createPlanService } from '../plans/service';
import { createOverrideService } from './service';

/**
 * #15 slice 6: plans/overrides persistence shape. Services hold no
 * state; everything lives in the shared PlansRepository store, so a
 * "store reopen" (fresh service instances over the same store, the
 * in-memory stand-in for the Postgres rows migration `0005` creates)
 * must see every grant, plan edit and version bump exactly as the
 * previous instance left it. The Drizzle implementation of the same
 * port is what composition roots bind when DATABASE_URL is set.
 */
const USER_ID = '00000000-0000-4000-8000-0000000000aa';
const FUTURE = '2027-01-01T00:00:00.000Z';
const NOW = new Date('2026-12-15T12:00:00.000Z');

function openStore(repository: InMemoryPlansRepository, now: () => Date = () => NOW) {
  const plans = createPlanService({ repository, now });
  const overrides = createOverrideService({ plans, repository, now });
  return { plans, overrides };
}

async function proId(repository: InMemoryPlansRepository): Promise<string> {
  const { plans } = await openStore(repository).plans.listAdmin();
  return plans.find((plan) => plan.slug === 'pro')!.id;
}

describe('plans/overrides persistence across a store reopen (#15 slice 6)', () => {
  it('grant → effective preview → reopen → revoke → reopen', async () => {
    const repository = new InMemoryPlansRepository();
    const first = openStore(repository);

    const before = await first.overrides.preview(USER_ID);
    expect(before).toMatchObject({ plan: 'free', source: 'default', version: PLAN_SEED_VERSION });
    expect(before.limits['max-templates']).toBe(3);

    const grant = await first.overrides.createOverride({
      userId: USER_ID,
      planId: await proId(repository),
      limitOverrides: { 'max-templates': 20 },
      expiresAt: FUTURE,
    });
    const preview = await first.overrides.preview(USER_ID);
    expect(preview).toMatchObject({ plan: 'pro', source: 'override', expiresAt: FUTURE });
    expect(preview.features).toContain('sync');
    expect(preview.limits['max-templates']).toBe(20);
    expect(preview.version).toBe(PLAN_SEED_VERSION + 1);

    // Reopen: brand-new services, same store. The grant and the shared
    // version survive; nothing was cached in the old instances.
    const reopened = openStore(repository);
    const afterReopen = await reopened.overrides.preview(USER_ID);
    expect(afterReopen).toEqual(preview);
    const listed = await reopened.overrides.listAdmin(USER_ID);
    expect(listed.version).toBe(PLAN_SEED_VERSION + 1);
    expect(listed.overrides.map((override) => override.id)).toEqual([grant.id]);

    const revoked = await reopened.overrides.deleteOverride(grant.id);
    expect(revoked.revokedAt).not.toBeNull();
    expect(revoked.deletedAt).not.toBeNull();

    const third = openStore(repository);
    const afterRevoke = await third.overrides.preview(USER_ID);
    expect(afterRevoke).toMatchObject({
      plan: 'free',
      source: 'default',
      version: PLAN_SEED_VERSION + 2,
    });
    expect(afterRevoke.limits['max-templates']).toBe(3);
    // The revoked row is still listed (tombstone), it just never applies.
    const finalList = await third.overrides.listAdmin(USER_ID);
    expect(finalList.overrides[0]?.revokedAt).not.toBeNull();
  });

  it('expired and revoked grants never apply; latest active grant wins', async () => {
    const repository = new InMemoryPlansRepository();
    const { overrides } = openStore(repository);
    const pro = await proId(repository);

    // Granted while valid, then the clock passes its expiry.
    const short = await overrides.createOverride({
      userId: USER_ID,
      planId: pro,
      limitOverrides: {},
      expiresAt: '2026-12-16T00:00:00.000Z',
    });
    const later = openStore(repository, () => new Date('2026-12-17T00:00:00.000Z'));
    expect(await later.overrides.preview(USER_ID)).toMatchObject({
      plan: 'free',
      source: 'default',
    });
    await later.overrides.deleteOverride(short.id);

    // Two active grants in the same millisecond (frozen clock): the
    // second grant wins, also after a reopen.
    const frozen = openStore(repository);
    await frozen.overrides.createOverride({
      userId: USER_ID,
      planId: null,
      limitOverrides: { 'max-templates': 7 },
      expiresAt: FUTURE,
    });
    const newest = await frozen.overrides.createOverride({
      userId: USER_ID,
      planId: pro,
      limitOverrides: { 'max-templates': 20 },
      expiresAt: FUTURE,
    });
    const reopened = openStore(repository);
    const preview = await reopened.overrides.preview(USER_ID);
    expect(preview).toMatchObject({ plan: 'pro', source: 'override' });
    expect(preview.limits['max-templates']).toBe(20);
    const listed = await reopened.overrides.listAdmin(USER_ID);
    const active = listed.overrides.filter((override) => override.revokedAt === null);
    expect(active[active.length - 1]?.id).toBe(newest.id);
    expect(new Date(newest.createdAt).getTime()).toBeGreaterThan(
      new Date(active[0]!.createdAt).getTime(),
    );
  });

  it('a plan edit and a grant bump one shared version, visible everywhere', async () => {
    const repository = new InMemoryPlansRepository();
    const { plans, overrides } = openStore(repository);
    const pro = await proId(repository);

    await plans.updatePlan(pro, { name: 'Pro Plus' });
    // The plan edit moved the version the override list and preview
    // carry — the store-local counters this slice removes could not.
    expect((await overrides.listAdmin()).version).toBe(PLAN_SEED_VERSION + 1);
    expect((await overrides.preview(USER_ID)).version).toBe(PLAN_SEED_VERSION + 1);
    expect((await plans.listAdmin()).version).toBe(PLAN_SEED_VERSION + 1);

    await overrides.createOverride({
      userId: USER_ID,
      planId: pro,
      limitOverrides: {},
      expiresAt: FUTURE,
    });
    const reopened = openStore(repository);
    expect((await reopened.plans.listAdmin()).version).toBe(PLAN_SEED_VERSION + 2);
    const renamed = (await reopened.plans.listAdmin()).plans.find(
      (plan) => plan.id === pro,
    );
    expect(renamed?.name).toBe('Pro Plus');
  });
});
