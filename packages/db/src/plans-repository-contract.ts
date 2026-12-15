import type { EntitlementOverride, Plan } from '@avuny/workout-contracts';
import { describe, expect, it } from 'vitest';
import {
  PLAN_SEED,
  PLAN_SEED_VERSION,
  type PlansRepository,
} from './plans-repository';

/**
 * One behaviour suite every PlansRepository implementation must pass, in
 * the shape of `packages/slides/src/repository-contract.ts`. It runs
 * against the in-memory implementation today; when a database is
 * reachable, the Drizzle implementation joins it by calling this
 * function with its own factory, so the two cannot drift apart without
 * a test failing.
 *
 * Factory precondition: a freshly seeded store — exactly `PLAN_SEED`
 * at `PLAN_SEED_VERSION` and no overrides (the in-memory seed, or a
 * database with migration `0005` applied and nothing written since).
 * The port has no single-row getter, so "get" behaviour is asserted
 * through the list reads, which return every row including
 * deactivated/tombstoned plans and expired/revoked overrides.
 *
 * Deliberately not exported from the package index: it imports vitest,
 * and the composition roots must not pull a test runner into runtime.
 * Import it by relative path from a test file.
 */
export function runPlansRepositoryContract(
  name: string,
  createRepository: () => Promise<PlansRepository>,
): void {
  const plan = (overrides: Partial<Plan> = {}): Plan => ({
    id: crypto.randomUUID(),
    createdAt: '2026-12-15T01:00:00.000Z',
    updatedAt: '2026-12-15T01:00:00.000Z',
    deletedAt: null,
    slug: 'team',
    name: 'Team',
    description: null,
    isDefault: false,
    isActive: true,
    sortOrder: 2,
    features: ['sync'],
    limits: {
      'max-templates': 20,
      'max-exercises-per-workout': null,
      'max-custom-exercises': 50,
    },
    ...overrides,
  });

  const override = (
    overrides: Partial<EntitlementOverride> = {},
  ): EntitlementOverride => ({
    id: crypto.randomUUID(),
    createdAt: '2026-12-15T01:00:00.000Z',
    updatedAt: '2026-12-15T01:00:00.000Z',
    deletedAt: null,
    userId: '00000000-0000-4000-8000-0000000000aa',
    planId: null,
    limitOverrides: { 'max-templates': 9 },
    expiresAt: '2027-01-01T00:00:00.000Z',
    revokedAt: null,
    ...overrides,
  });

  describe(`PlansRepository contract: ${name}`, () => {
    it('starts from the seeded defaults at the seed version, ordered for admin', async () => {
      const repository = await createRepository();
      expect(await repository.getVersion()).toBe(PLAN_SEED_VERSION);
      const plans = await repository.listPlans();
      expect(plans).toEqual(PLAN_SEED);
      expect(plans.map((item) => item.slug)).toEqual(['free', 'pro']);
      expect(plans[0]?.isDefault).toBe(true);
      expect(plans[1]?.limits['max-templates']).toBeNull();
      expect(await repository.listOverrides()).toEqual([]);
      expect(
        await repository.listOverridesForUser(
          '00000000-0000-4000-8000-0000000000aa',
        ),
      ).toEqual([]);
    });

    it('lists plans by sortOrder then slug, including deactivated/tombstoned rows', async () => {
      const repository = await createRepository();
      await repository.savePlans([
        plan({ slug: 'zeta', sortOrder: 2 }),
        plan({ slug: 'alpha', sortOrder: 2 }),
        plan({
          slug: 'retired',
          sortOrder: 3,
          isActive: false,
          deletedAt: '2026-12-15T02:00:00.000Z',
        }),
      ]);
      const plans = await repository.listPlans();
      expect(plans.map((item) => item.slug)).toEqual([
        'free',
        'pro',
        'alpha',
        'zeta',
        'retired',
      ]);
      const retired = plans.find((item) => item.slug === 'retired');
      expect(retired).toMatchObject({
        isActive: false,
        deletedAt: '2026-12-15T02:00:00.000Z',
      });
    });

    it('upserts a plan by id instead of duplicating it', async () => {
      const repository = await createRepository();
      const created = plan();
      await repository.savePlans([created]);
      await repository.savePlans([
        {
          ...created,
          name: 'Team Plus',
          updatedAt: '2026-12-15T03:00:00.000Z',
        },
      ]);
      const matches = (await repository.listPlans()).filter(
        (item) => item.id === created.id,
      );
      expect(matches).toHaveLength(1);
      expect(matches[0]).toMatchObject({
        name: 'Team Plus',
        updatedAt: '2026-12-15T03:00:00.000Z',
      });
    });

    it('bumps the version exactly once per savePlans call, however many rows', async () => {
      const repository = await createRepository();
      const [free, pro] = await repository.listPlans();
      // A default promotion saves the demoted and promoted rows together;
      // the returned version and the row state are visible together, so a
      // reader keying off the version can never see one without the other.
      const version = await repository.savePlans([
        { ...pro!, isDefault: true },
        { ...free!, isDefault: false },
      ]);
      expect(version).toBe(PLAN_SEED_VERSION + 1);
      expect(await repository.getVersion()).toBe(version);
      const plans = await repository.listPlans();
      expect(
        plans.filter((item) => item.isDefault).map((item) => item.slug),
      ).toEqual(['pro']);

      // An empty save is not a mutation and must not move the cache key.
      expect(await repository.savePlans([])).toBe(version);
      expect(await repository.getVersion()).toBe(version);
    });

    it('saves and lists overrides in createdAt then id order, latest last per user', async () => {
      const repository = await createRepository();
      const userId = '00000000-0000-4000-8000-0000000000aa';
      const later = override({
        id: '00000000-0000-4000-8000-0000000000b2',
        userId,
        createdAt: '2026-12-15T01:00:01.000Z',
      });
      const earlier = override({
        id: '00000000-0000-4000-8000-0000000000b1',
        userId,
      });
      // Same createdAt as `earlier`: the id tiebreak decides the order.
      const tiebreak = override({
        id: '00000000-0000-4000-8000-0000000000b0',
        userId,
        revokedAt: '2026-12-15T04:00:00.000Z',
      });
      const otherUser = override({
        id: '00000000-0000-4000-8000-0000000000b3',
        userId: '00000000-0000-4000-8000-0000000000bb',
      });
      for (const row of [later, earlier, tiebreak, otherUser]) {
        await repository.saveOverride(row);
      }
      // All rows list, including the revoked one; per-user reads isolate.
      expect(
        (await repository.listOverrides()).map((item) => item.id.slice(-2)),
      ).toEqual(['b0', 'b1', 'b3', 'b2']);
      const mine = await repository.listOverridesForUser(userId);
      expect(mine.map((item) => item.id.slice(-2))).toEqual(['b0', 'b1', 'b2']);
      // The port exposes no latest-grant read; ordering is the contract
      // the resolver's latest-wins relies on, so the last row is latest.
      expect(mine.at(-1)?.id).toBe(later.id);
      expect(await repository.getVersion()).toBe(PLAN_SEED_VERSION + 4);
    });

    it('upserts an override by id (revoke) and bumps the version once', async () => {
      const repository = await createRepository();
      const granted = override();
      expect(await repository.saveOverride(granted)).toBe(
        PLAN_SEED_VERSION + 1,
      );
      const revoked = {
        ...granted,
        revokedAt: '2026-12-15T05:00:00.000Z',
        updatedAt: '2026-12-15T05:00:00.000Z',
      };
      expect(await repository.saveOverride(revoked)).toBe(
        PLAN_SEED_VERSION + 2,
      );
      expect(await repository.getVersion()).toBe(PLAN_SEED_VERSION + 2);
      const rows = await repository.listOverrides();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toEqual(revoked);
    });

    it('keeps plan and override saves on one shared, monotonic version', async () => {
      const repository = await createRepository();
      const versions = [
        await repository.savePlans([plan()]),
        await repository.saveOverride(override()),
        await repository.savePlans([plan({ slug: 'solo', sortOrder: 4 })]),
      ];
      expect(versions).toEqual([
        PLAN_SEED_VERSION + 1,
        PLAN_SEED_VERSION + 2,
        PLAN_SEED_VERSION + 3,
      ]);
      expect(await repository.getVersion()).toBe(PLAN_SEED_VERSION + 3);
    });

    it('isolates stored rows from caller mutation in both directions', async () => {
      const repository = await createRepository();
      const row = plan();
      await repository.savePlans([row]);
      row.name = 'Mutated after save';
      row.limits['max-templates'] = 999;
      const listed = (await repository.listPlans()).find(
        (item) => item.id === row.id,
      );
      expect(listed).toMatchObject({ name: 'Team' });
      expect(listed?.limits['max-templates']).toBe(20);

      listed!.name = 'Mutated after list';
      listed!.limits['max-templates'] = 888;
      const again = (await repository.listPlans()).find(
        (item) => item.id === row.id,
      );
      expect(again).toMatchObject({ name: 'Team' });
      expect(again?.limits['max-templates']).toBe(20);
    });
  });
}
