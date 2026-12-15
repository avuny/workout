import {
  createPlanRequestSchema,
  updatePlanRequestSchema,
  type AdminPlansResponse,
  type Plan,
} from '@avuny/workout-contracts';
import {
  InMemoryPlansRepository,
  PLAN_SEED,
  PLAN_SEED_VERSION,
  type PlansRepository,
} from '@avuny/workout-db';

/**
 * Plans/limits admin (#27, CRUD tier): the plan definitions an admin edits.
 * Rows persist behind the shared `PlansRepository` port
 * (packages/db, migration `0005`): platform-server binds Postgres when
 * `DATABASE_URL` is set and the seeded in-memory store otherwise, and
 * apps/server resolves `GET /entitlements` from the same tables, so an
 * edit here reaches clients with the shared config version bumped in
 * the same write. This service holds no state of its own.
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

/** Seed defaults now live with the repository (migration `0005` inserts them). */
export { PLAN_SEED, PLAN_SEED_VERSION };

function validation(message: string): PlanServiceError {
  return new PlanServiceError('VALIDATION', 400, message);
}

function conflict(message: string): PlanServiceError {
  return new PlanServiceError('CONFLICT', 409, message);
}

export function createPlanService(deps: {
  repository?: PlansRepository;
  now?: () => Date;
  newId?: () => string;
  /** Dev/test seed override; ignored when a repository is supplied. */
  seed?: Plan[];
} = {}): PlanService {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const repository =
    deps.repository ?? new InMemoryPlansRepository(deps.seed ?? PLAN_SEED);

  function find(plans: Plan[], id: string): Plan {
    const plan = plans.find((candidate) => candidate.id === id);
    if (!plan) throw new PlanServiceError('NOT_FOUND', 404, 'That plan no longer exists. Reload and try again.');
    return plan;
  }

  /**
   * Making `plan` the default demotes the previous default; the demoted
   * rows are returned so the caller saves them in the same write (one
   * version bump, and the one-default index never sees two defaults).
   */
  function promoteDefault(plans: Plan[], plan: Plan, at: string): Plan[] {
    const demoted: Plan[] = [];
    for (const other of plans) {
      if (other.id !== plan.id && other.isDefault) {
        demoted.push({ ...other, isDefault: false, updatedAt: at });
      }
    }
    plan.isDefault = true;
    return demoted;
  }

  return {
    async listAdmin() {
      const [version, plans] = await Promise.all([
        repository.getVersion(),
        repository.listPlans(),
      ]);
      return { version, plans };
    },

    async createPlan(input) {
      const parsed = createPlanRequestSchema.safeParse(input);
      if (!parsed.success) throw validation('Check the plan fields and try again.');
      const data = parsed.data;
      const plans = await repository.listPlans();
      if (plans.some((plan) => plan.slug === data.slug)) {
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
      const demoted = data.isDefault ? promoteDefault(plans, plan, at) : [];
      await repository.savePlans([...demoted, plan]);
      return structuredClone(plan);
    },

    async updatePlan(id, input) {
      const parsed = updatePlanRequestSchema.safeParse(input);
      if (!parsed.success) throw validation('Check the plan fields and try again.');
      const data = parsed.data;
      const plans = await repository.listPlans();
      const plan = { ...find(plans, id) };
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
      const demoted = nextDefault && !plan.isDefault ? promoteDefault(plans, plan, at) : [];
      plan.updatedAt = at;
      await repository.savePlans([...demoted, plan]);
      return structuredClone(plan);
    },

    async deletePlan(id) {
      const plans = await repository.listPlans();
      const plan = { ...find(plans, id) };
      if (plan.isDefault) {
        throw conflict('The default plan cannot be deactivated. Make another plan the default first.');
      }
      if (!plan.isActive) return structuredClone(plan);
      const at = now().toISOString();
      plan.isActive = false;
      plan.deletedAt = at;
      plan.updatedAt = at;
      await repository.savePlans([plan]);
      return structuredClone(plan);
    },
  };
}
