import type { EntitlementOverride, Plan } from '@avuny/workout-contracts';
import { PLAN_SEED, PLAN_SEED_VERSION, type PlansRepository } from '@avuny/workout-db';

/**
 * Entitlements persistence port (Slice 7, #15). Plans and per-user
 * overrides are platform-admin data; the config version is bumped on
 * every plan/override mutation and doubles as the client cache key.
 *
 * Production binds the shared Postgres `PlansRepository`
 * (packages/db, migration `0005`) through the adapter below, so an
 * admin grant on platform-server resolves here. Local dev/test keeps
 * the in-memory repository seeded with the same editable defaults —
 * the same pattern as catalog/slides.
 */
export interface EntitlementsRepository {
  listPlans(): Promise<Plan[]>;
  listOverridesForUser(userId: string): Promise<EntitlementOverride[]>;
  getVersion(): Promise<number>;
}

/** Editable seed defaults (approved shape, #15): Free capped, Pro unlimited. */
export const ENTITLEMENTS_SEED_VERSION = PLAN_SEED_VERSION;
export const ENTITLEMENTS_SEED_PLANS: Plan[] = PLAN_SEED;

const clonePlan = (p: Plan): Plan => ({
  ...p,
  features: [...p.features],
  limits: { ...p.limits },
});
const cloneOverride = (o: EntitlementOverride): EntitlementOverride => ({
  ...o,
  limitOverrides: { ...o.limitOverrides },
});

export class InMemoryEntitlementsRepository implements EntitlementsRepository {
  private plans: Plan[];
  private overrides: EntitlementOverride[];
  private version: number;

  constructor(
    plans: Plan[] = ENTITLEMENTS_SEED_PLANS,
    overrides: EntitlementOverride[] = [],
    version: number = ENTITLEMENTS_SEED_VERSION,
  ) {
    this.plans = plans.map(clonePlan);
    this.overrides = overrides.map(cloneOverride);
    this.version = version;
  }

  async listPlans(): Promise<Plan[]> {
    return this.plans.map(clonePlan);
  }

  async listOverridesForUser(userId: string): Promise<EntitlementOverride[]> {
    return this.overrides.filter((o) => o.userId === userId).map(cloneOverride);
  }

  async getVersion(): Promise<number> {
    return this.version;
  }
}

/** Read side of the shared plans store, bound in production deps. */
export class PlansEntitlementsRepository implements EntitlementsRepository {
  constructor(private readonly plans: PlansRepository) {}

  listPlans(): Promise<Plan[]> {
    return this.plans.listPlans();
  }

  listOverridesForUser(userId: string): Promise<EntitlementOverride[]> {
    return this.plans.listOverridesForUser(userId);
  }

  getVersion(): Promise<number> {
    return this.plans.getVersion();
  }
}
