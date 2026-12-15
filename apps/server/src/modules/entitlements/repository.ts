import type { EntitlementOverride, Plan } from '@avuny/workout-contracts';

/**
 * Entitlements persistence port (Slice 7, #15). Plans and per-user
 * overrides are platform-admin data; the config version is bumped on
 * every plan/override mutation and doubles as the client cache key.
 *
 * Until the server migration for plans/overrides tables is allocated
 * on #18 and the shared Postgres binding lands, the composition root
 * binds the in-memory repository below seeded with the editable
 * defaults — the same dev/test pattern as catalog/slides. Admin edits
 * therefore do not persist across restarts yet; that limitation is
 * named in the module README and PROGRESS.md.
 */
export interface EntitlementsRepository {
  listPlans(): Promise<Plan[]>;
  listOverridesForUser(userId: string): Promise<EntitlementOverride[]>;
  getVersion(): Promise<number>;
}

const SEED_TIMESTAMP = '2026-12-15T00:00:00.000Z';

/** Editable seed defaults (approved shape, #15): Free capped, Pro unlimited. */
export const ENTITLEMENTS_SEED_VERSION = 1;
export const ENTITLEMENTS_SEED_PLANS: Plan[] = [
  {
    id: '01970000-0000-4000-8000-000000000001',
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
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
  },
  {
    id: '01970000-0000-4000-8000-000000000002',
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
    deletedAt: null,
    slug: 'pro',
    name: 'Pro',
    description: null,
    isDefault: false,
    isActive: true,
    sortOrder: 1,
    features: ['sync', 'charts', 'ai-plan'],
    limits: {
      'max-templates': null,
      'max-exercises-per-workout': null,
      'max-custom-exercises': null,
    },
  },
];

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
