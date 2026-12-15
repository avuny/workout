import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  InMemoryPlansRepository,
  PLAN_SEED,
  PLAN_SEED_VERSION,
} from './plans-repository';

describe('InMemoryPlansRepository (#15 slice 6 store shape)', () => {
  it('seeds the editable defaults at the seed version, ordered for admin', async () => {
    const repository = new InMemoryPlansRepository();
    expect(await repository.getVersion()).toBe(PLAN_SEED_VERSION);
    const plans = await repository.listPlans();
    expect(plans.map((plan) => plan.slug)).toEqual(['free', 'pro']);
    expect(plans[0]?.isDefault).toBe(true);
    expect(plans[1]?.limits['max-templates']).toBeNull();
    expect(await repository.listOverrides()).toEqual([]);
  });

  it('bumps the shared version exactly once per save, however many rows', async () => {
    const repository = new InMemoryPlansRepository();
    const [free, pro] = await repository.listPlans();
    // A default promotion saves the demoted and promoted rows together.
    const version = await repository.savePlans([
      { ...free!, isDefault: false },
      { ...pro!, isDefault: true },
    ]);
    expect(version).toBe(PLAN_SEED_VERSION + 1);
    expect(await repository.getVersion()).toBe(PLAN_SEED_VERSION + 1);
    const plans = await repository.listPlans();
    expect(plans.filter((plan) => plan.isDefault).map((plan) => plan.slug)).toEqual(['pro']);

    // An empty save is not a mutation and must not move the cache key.
    expect(await repository.savePlans([])).toBe(PLAN_SEED_VERSION + 1);
  });

  it('isolates stored rows from caller mutation', async () => {
    const repository = new InMemoryPlansRepository();
    const [free] = await repository.listPlans();
    free!.name = 'Mutated';
    free!.limits['max-templates'] = 999;
    const [again] = await repository.listPlans();
    expect(again?.name).toBe('Free');
    expect(again?.limits['max-templates']).toBe(3);
  });

  it('lists overrides per user in grant order', async () => {
    const repository = new InMemoryPlansRepository();
    const base = {
      createdAt: '2026-12-15T00:00:00.000Z',
      updatedAt: '2026-12-15T00:00:00.000Z',
      deletedAt: null,
      planId: null,
      limitOverrides: { 'max-templates': 9 },
      expiresAt: '2027-01-01T00:00:00.000Z',
      revokedAt: null,
    };
    await repository.saveOverride({
      ...base,
      id: '00000000-0000-4000-8000-0000000000b2',
      userId: '00000000-0000-4000-8000-0000000000aa',
      createdAt: '2026-12-15T00:00:01.000Z',
    });
    await repository.saveOverride({
      ...base,
      id: '00000000-0000-4000-8000-0000000000b1',
      userId: '00000000-0000-4000-8000-0000000000aa',
    });
    await repository.saveOverride({
      ...base,
      id: '00000000-0000-4000-8000-0000000000b3',
      userId: '00000000-0000-4000-8000-0000000000bb',
    });
    const mine = await repository.listOverridesForUser(
      '00000000-0000-4000-8000-0000000000aa',
    );
    expect(mine.map((override) => override.id.slice(-2))).toEqual(['b1', 'b2']);
    expect(await repository.getVersion()).toBe(PLAN_SEED_VERSION + 3);
  });
});

describe('migration 0005 seed parity', () => {
  it('inserts the exact PLAN_SEED rows and seed config version', () => {
    const sql = readFileSync(
      new URL('../migrations/0005_plans_overrides.sql', import.meta.url),
      'utf8',
    );
    for (const plan of PLAN_SEED) {
      expect(sql).toContain(plan.id);
      expect(sql).toContain(`'${plan.slug}'`);
    }
    expect(sql).toContain('"entitlements_config"');
    expect(sql).toContain(`VALUES (1, ${PLAN_SEED_VERSION},`);
    // Re-running the migration must never overwrite an admin edit.
    expect(sql).toContain('ON CONFLICT DO NOTHING');
  });
});
