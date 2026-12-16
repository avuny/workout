import {
  entitlementOverrideSchema,
  planSchema,
  type EntitlementOverride,
  type Plan,
} from '@avuny/workout-contracts';
import { asc, eq, sql } from 'drizzle-orm';
import type { Db } from './client';
import { entitlementOverrides, entitlementsConfig, plans } from './schema/plans/plans';

/**
 * Plans/overrides persistence port (Slice 7, #15 slice 6). One store
 * shared by both composition roots: platform-server writes plans and
 * per-user overrides through it, apps/server reads the same rows to
 * resolve `GET /entitlements`. It lives beside the schema in
 * packages/db because both servers already depend on this package and
 * `packages/entitlements` stays pure evaluation; the services keep the
 * rules, this layer only persists rows and the shared config version.
 *
 * Every save bumps the shared config version exactly once, atomically
 * with the row write(s) — `db.batch` is one Neon transaction — so the
 * version the admin list, the override preview and the client ETag
 * carry can never disagree about whether a mutation happened.
 */
export interface PlansRepository {
  /** All plans including deactivated/tombstoned, sortOrder then slug. */
  listPlans(): Promise<Plan[]>;
  /** All overrides including expired/revoked, createdAt then id. */
  listOverrides(): Promise<EntitlementOverride[]>;
  listOverridesForUser(userId: string): Promise<EntitlementOverride[]>;
  getVersion(): Promise<number>;
  /**
   * Upsert the given plan rows (a default promotion passes the demoted
   * and promoted rows together) and bump the config version once.
   * Returns the new version. An empty list writes and bumps nothing.
   */
  savePlans(rows: Plan[]): Promise<number>;
  /** Upsert one override row and bump the config version once. */
  saveOverride(row: EntitlementOverride): Promise<number>;
}

const SEED_AT = '2026-12-15T00:00:00.000Z';

/**
 * Editable seed defaults (approved shape, #15): Free capped, Pro
 * unlimited (`null` limit = unlimited). Migration `0005` inserts these
 * exact rows; the in-memory store seeds from the same constant, so
 * dev/test and a freshly migrated database start identical. The ids
 * are the platform-admin seed ids slices 4–5 already granted against;
 * the server entitlements seed previously carried different ids for
 * the same rows, which is exactly the drift this slice removes.
 */
export const PLAN_SEED: Plan[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    createdAt: SEED_AT,
    updatedAt: SEED_AT,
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
    id: '00000000-0000-4000-8000-000000000002',
    createdAt: SEED_AT,
    updatedAt: SEED_AT,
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

export const PLAN_SEED_VERSION = 1;

const byPlanOrder = (a: Plan, b: Plan): number =>
  a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug);
const byOverrideOrder = (a: EntitlementOverride, b: EntitlementOverride): number =>
  a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);

/**
 * Write order for one `savePlans` batch: every non-default row before
 * the default row, relative order otherwise preserved, input untouched.
 * A default promotion passes the demoted and promoted rows together;
 * demoting first means the one-default partial unique index is never
 * tripped mid-batch, whichever order the caller listed them in. The
 * Drizzle implementation writes in this order; the in-memory one needs
 * no ordering but shares the helper so the rule has one home.
 */
export function orderPlansForSave(rows: Plan[]): Plan[] {
  return [...rows].sort((a, b) => Number(a.isDefault) - Number(b.isDefault));
}

/**
 * Dev/test implementation, seeded like a freshly migrated database.
 * Loses data on restart; bound only where the composition root says
 * so (no `DATABASE_URL` on platform-server, local env on apps/server).
 * A new service over the same instance is a "store reopen": services
 * hold no state of their own, so reopening proves persistence shape.
 */
export class InMemoryPlansRepository implements PlansRepository {
  private readonly planRows = new Map<string, Plan>();
  private readonly overrideRows = new Map<string, EntitlementOverride>();
  private version: number;

  constructor(
    seedPlans: Plan[] = PLAN_SEED,
    seedOverrides: EntitlementOverride[] = [],
    version: number = PLAN_SEED_VERSION,
  ) {
    for (const plan of seedPlans) this.planRows.set(plan.id, structuredClone(plan));
    for (const override of seedOverrides) {
      this.overrideRows.set(override.id, structuredClone(override));
    }
    this.version = version;
  }

  async listPlans(): Promise<Plan[]> {
    return [...this.planRows.values()].sort(byPlanOrder).map((plan) => structuredClone(plan));
  }

  async listOverrides(): Promise<EntitlementOverride[]> {
    return [...this.overrideRows.values()]
      .sort(byOverrideOrder)
      .map((override) => structuredClone(override));
  }

  async listOverridesForUser(userId: string): Promise<EntitlementOverride[]> {
    return (await this.listOverrides()).filter((override) => override.userId === userId);
  }

  async getVersion(): Promise<number> {
    return this.version;
  }

  async savePlans(rows: Plan[]): Promise<number> {
    if (rows.length === 0) return this.version;
    for (const row of orderPlansForSave(rows)) {
      this.planRows.set(row.id, structuredClone(row));
    }
    this.version += 1;
    return this.version;
  }

  async saveOverride(row: EntitlementOverride): Promise<number> {
    this.overrideRows.set(row.id, structuredClone(row));
    this.version += 1;
    return this.version;
  }
}

type PlanRow = typeof plans.$inferSelect;
type OverrideRow = typeof entitlementOverrides.$inferSelect;

/** Rows are parsed against the contract: corrupt jsonb fails loud, never serves. */
const toPlan = (row: PlanRow): Plan =>
  planSchema.parse({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    slug: row.slug,
    name: row.name,
    description: row.description,
    isDefault: row.isDefault,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    features: row.features,
    limits: row.limits,
  });

const toOverride = (row: OverrideRow): EntitlementOverride =>
  entitlementOverrideSchema.parse({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    userId: row.userId,
    planId: row.planId,
    limitOverrides: row.limitOverrides,
    expiresAt: row.expiresAt.toISOString(),
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
  });

const planValues = (plan: Plan) => ({
  id: plan.id,
  createdAt: new Date(plan.createdAt),
  updatedAt: new Date(plan.updatedAt),
  deletedAt: plan.deletedAt ? new Date(plan.deletedAt) : null,
  slug: plan.slug,
  name: plan.name,
  description: plan.description,
  isDefault: plan.isDefault,
  isActive: plan.isActive,
  sortOrder: plan.sortOrder,
  features: plan.features,
  limits: plan.limits,
});

const overrideValues = (override: EntitlementOverride) => ({
  id: override.id,
  createdAt: new Date(override.createdAt),
  updatedAt: new Date(override.updatedAt),
  deletedAt: override.deletedAt ? new Date(override.deletedAt) : null,
  userId: override.userId,
  planId: override.planId,
  limitOverrides: override.limitOverrides,
  expiresAt: new Date(override.expiresAt),
  revokedAt: override.revokedAt ? new Date(override.revokedAt) : null,
});

/**
 * Postgres implementation (Neon HTTP driver, see client.ts). No
 * interactive transactions over HTTP, so each save is one `db.batch`:
 * row upsert(s) plus the config-version bump in a single transaction.
 * Rows write in `orderPlansForSave` order (non-default first) so a
 * default promotion demotes before it promotes and never trips the
 * one-default partial unique index.
 */
export class DrizzlePlansRepository implements PlansRepository {
  constructor(
    private readonly db: Db,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async listPlans(): Promise<Plan[]> {
    const rows = await this.db
      .select()
      .from(plans)
      .orderBy(asc(plans.sortOrder), asc(plans.slug));
    return rows.map(toPlan);
  }

  async listOverrides(): Promise<EntitlementOverride[]> {
    const rows = await this.db
      .select()
      .from(entitlementOverrides)
      .orderBy(asc(entitlementOverrides.createdAt), asc(entitlementOverrides.id));
    return rows.map(toOverride);
  }

  async listOverridesForUser(userId: string): Promise<EntitlementOverride[]> {
    const rows = await this.db
      .select()
      .from(entitlementOverrides)
      .where(eq(entitlementOverrides.userId, userId))
      .orderBy(asc(entitlementOverrides.createdAt), asc(entitlementOverrides.id));
    return rows.map(toOverride);
  }

  async getVersion(): Promise<number> {
    const rows = await this.db
      .select({ version: entitlementsConfig.version })
      .from(entitlementsConfig)
      .where(eq(entitlementsConfig.id, 1))
      .limit(1);
    // Migration 0005 seeds the singleton; a missing row reads as the
    // seed version rather than failing every entitlements read.
    return rows[0]?.version ?? PLAN_SEED_VERSION;
  }

  /** Config-version bump; runs inside the same batch as the row write. */
  private bumpVersion() {
    const at = this.now();
    return this.db
      .insert(entitlementsConfig)
      .values({ id: 1, version: PLAN_SEED_VERSION + 1, updatedAt: at })
      .onConflictDoUpdate({
        target: entitlementsConfig.id,
        set: { version: sql`${entitlementsConfig.version} + 1`, updatedAt: at },
      })
      .returning({ version: entitlementsConfig.version });
  }

  async savePlans(rows: Plan[]): Promise<number> {
    if (rows.length === 0) return this.getVersion();
    const ordered = orderPlansForSave(rows);
    const statements = ordered.map((plan) => {
      const values = planValues(plan);
      return this.db
        .insert(plans)
        .values(values)
        .onConflictDoUpdate({ target: plans.id, set: values });
    });
    // The statement list is dynamic (one upsert per row), so it cannot
    // be the literal tuple db.batch is typed for; every element is a
    // batch item and Neon runs the array as one transaction.
    const batch = [...statements, this.bumpVersion()] as unknown as Parameters<
      Db['batch']
    >[0];
    const results = await this.db.batch(batch);
    const bumped = results[results.length - 1] as { version: number }[];
    return bumped[0]?.version ?? this.getVersion();
  }

  async saveOverride(row: EntitlementOverride): Promise<number> {
    const values = overrideValues(row);
    const results = await this.db.batch([
      this.db
        .insert(entitlementOverrides)
        .values(values)
        .onConflictDoUpdate({ target: entitlementOverrides.id, set: values }),
      this.bumpVersion(),
    ]);
    const bumped = results[1] as { version: number }[];
    return bumped[0]?.version ?? this.getVersion();
  }
}
