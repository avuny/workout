import {
  createPlanRequestSchema,
  updatePlanRequestSchema,
  type AdminPlansResponse,
  type Plan,
} from '@avuny/workout-contracts';

/**
 * Plans/limits admin (#27, CRUD tier): the plan definitions an admin edits.
 * Seeded in memory, dev/test only like slides/catalog/audit — the shared
 * Postgres binding (owner decision, no migration self-picked) is what makes
 * an edit here reach the entitlements API, and it binds in the composition
 * roots only. Until then this store and the server entitlements seed carry
 * the same editable defaults and can drift; the version counter is local to
 * this store for the same reason.
 *
 * Invariants (from the plan contract): exactly one active plan is the
 * default, the default cannot be deactivated or un-defaulted without a
 * replacement, deleting is deactivation plus the sync tombstone, and slugs
 * are unique and immutable. Every mutation bumps the config version.
 */
export type PlanErrorCode = 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT';

export class PlanServiceError extends Error {
  constructor(
    readonly code: PlanErrorCode,
    readonly status: 400 | 404 | 409,
    message: string,
  ) {
    super(message);
    this.name = 'PlanServiceError';
  }
}

export interface PlanService {
  listAdmin(): Promise<AdminPlansResponse>;
  createPlan(input: unknown): Promise<Plan>;
  updatePlan(id: string, input: unknown): Promise<Plan>;
  deletePlan(id: string): Promise<Plan>;
}

const SEED_AT = '2026-12-15T00:00:00.000Z';

/** Editable defaults, matching the server entitlements seed (#15 slice 2). */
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

function validation(message: string): PlanServiceError {
  return new PlanServiceError('VALIDATION', 400, message);
}

function conflict(message: string): PlanServiceError {
  return new PlanServiceError('CONFLICT', 409, message);
}

export function createPlanService(deps: {
  now?: () => Date;
  newId?: () => string;
  seed?: Plan[];
} = {}): PlanService {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const plans = new Map<string, Plan>(
    (deps.seed ?? PLAN_SEED).map((plan) => [plan.id, structuredClone(plan)]),
  );
  let version = PLAN_SEED_VERSION;

  const sorted = (): Plan[] =>
    [...plans.values()]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug))
      .map((plan) => structuredClone(plan));

  function find(id: string): Plan {
    const plan = plans.get(id);
    if (!plan) throw new PlanServiceError('NOT_FOUND', 404, 'That plan no longer exists. Reload and try again.');
    return plan;
  }

  /** Making `plan` the default demotes the previous default in the same write. */
  function promoteDefault(plan: Plan, at: string): void {
    for (const other of plans.values()) {
      if (other.id !== plan.id && other.isDefault) {
        other.isDefault = false;
        other.updatedAt = at;
      }
    }
    plan.isDefault = true;
  }

  return {
    async listAdmin() {
      return { version, plans: sorted() };
    },

    async createPlan(input) {
      const parsed = createPlanRequestSchema.safeParse(input);
      if (!parsed.success) throw validation('Check the plan fields and try again.');
      const data = parsed.data;
      if ([...plans.values()].some((plan) => plan.slug === data.slug)) {
        throw conflict(`A plan with slug "${data.slug}" already exists.`);
      }
      const at = now().toISOString();
      const plan: Plan = {
        id: newId(),
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
        slug: data.slug,
        name: data.name,
        description: data.description,
        isDefault: false,
        isActive: true,
        sortOrder: data.sortOrder,
        features: data.features,
        limits: data.limits,
      };
      plans.set(plan.id, plan);
      if (data.isDefault) promoteDefault(plan, at);
      version += 1;
      return structuredClone(plan);
    },

    async updatePlan(id, input) {
      const parsed = updatePlanRequestSchema.safeParse(input);
      if (!parsed.success) throw validation('Check the plan fields and try again.');
      const data = parsed.data;
      const plan = find(id);
      const nextActive = data.isActive ?? plan.isActive;
      const nextDefault = data.isDefault ?? plan.isDefault;
      if (nextDefault && !nextActive) {
        throw conflict('The default plan must stay active. Make another plan the default first.');
      }
      if (plan.isDefault && !nextDefault && data.isDefault === false) {
        throw conflict('Exactly one plan is the default. Make another plan the default instead.');
      }
      const at = now().toISOString();
      if (data.name !== undefined) plan.name = data.name;
      if (data.description !== undefined) plan.description = data.description;
      if (data.sortOrder !== undefined) plan.sortOrder = data.sortOrder;
      if (data.features !== undefined) plan.features = data.features;
      if (data.limits !== undefined) plan.limits = data.limits;
      if (data.isActive !== undefined) {
        plan.isActive = data.isActive;
        // Deactivation carries the sync tombstone; reactivating clears it.
        plan.deletedAt = data.isActive ? null : at;
      }
      if (nextDefault && !plan.isDefault) promoteDefault(plan, at);
      plan.updatedAt = at;
      version += 1;
      return structuredClone(plan);
    },

    async deletePlan(id) {
      const plan = find(id);
      if (plan.isDefault) {
        throw conflict('The default plan cannot be deactivated. Make another plan the default first.');
      }
      if (!plan.isActive) return structuredClone(plan);
      const at = now().toISOString();
      plan.isActive = false;
      plan.deletedAt = at;
      plan.updatedAt = at;
      version += 1;
      return structuredClone(plan);
    },
  };
}
