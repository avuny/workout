import {
  createOverrideRequestSchema,
  updateOverrideRequestSchema,
  type AdminOverridesResponse,
  type EntitlementOverride,
  type Entitlements,
} from '@avuny/workout-contracts';
import { InMemoryPlansRepository, type PlansRepository } from '@avuny/workout-db';
import { resolveEntitlements } from '@avuny/workout-entitlements';
import type { PlanService } from '../plans/service';

/**
 * Per-user entitlement overrides admin (#15 slice 4, CRUD tier): the grants
 * an admin gives one user on top of the default plan. Rows persist behind
 * the shared `PlansRepository` port (packages/db, migration `0005`):
 * platform-server binds Postgres when `DATABASE_URL` is set and the seeded
 * in-memory store otherwise, and apps/server resolves `GET /entitlements`
 * from the same tables, so a grant here reaches clients with the shared
 * config version bumped in the same write. This service holds no state
 * of its own.
 *
 * Rules: a grant always expires and the expiry must lie in the future; a
 * granted plan must exist and be active (resolution would silently fall
 * back to the default for an inactive plan, so granting one is refused
 * here instead); revoking sets `revokedAt` plus the sync tombstone and is
 * final — a revoked override cannot be edited back to life, grant a new
 * one. Expired/revoked overrides never apply; when several are active the
 * latest created wins (that resolution lives in `packages/entitlements`,
 * shared with the preview below). Every mutation bumps the config version.
 */
export type OverrideErrorCode = 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT';

export class OverrideServiceError extends Error {
  constructor(
    readonly code: OverrideErrorCode,
    readonly status: 400 | 404 | 409,
    message: string,
  ) {
    super(message);
    this.name = 'OverrideServiceError';
  }
}

export interface OverrideService {
  listAdmin(userId?: string): Promise<AdminOverridesResponse>;
  createOverride(input: unknown): Promise<EntitlementOverride>;
  updateOverride(id: string, input: unknown): Promise<EntitlementOverride>;
  /** Revoke: `revokedAt` + tombstone. Idempotent on an already-revoked row. */
  deleteOverride(id: string): Promise<EntitlementOverride>;
  /** Effective entitlements for a user, resolved exactly as clients get them. */
  preview(userId: string): Promise<Entitlements>;
}

export const OVERRIDE_SEED_VERSION = 1;

function validation(message: string): OverrideServiceError {
  return new OverrideServiceError('VALIDATION', 400, message);
}

function conflict(message: string): OverrideServiceError {
  return new OverrideServiceError('CONFLICT', 409, message);
}

export function createOverrideService(deps: {
  plans: PlanService;
  repository?: PlansRepository;
  now?: () => Date;
  newId?: () => string;
  /** Dev/test seed override; ignored when a repository is supplied. */
  seed?: EntitlementOverride[];
}): OverrideService {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const repository =
    deps.repository ?? new InMemoryPlansRepository(undefined, deps.seed ?? []);

  function find(overrides: EntitlementOverride[], id: string): EntitlementOverride {
    const override = overrides.find((candidate) => candidate.id === id);
    if (!override) {
      throw new OverrideServiceError(
        'NOT_FOUND',
        404,
        'That override no longer exists. Reload and try again.',
      );
    }
    return override;
  }

  function checkExpiry(expiresAt: string): void {
    if (new Date(expiresAt).getTime() <= now().getTime()) {
      throw validation('The expiry must be in the future; an override never grants forever.');
    }
  }

  async function checkPlan(planId: string | null): Promise<void> {
    if (planId === null) return;
    const { plans } = await deps.plans.listAdmin();
    const plan = plans.find((candidate) => candidate.id === planId);
    if (!plan) throw validation('That plan no longer exists. Reload and pick another.');
    if (!plan.isActive || plan.deletedAt !== null) {
      throw conflict(
        `The ${plan.name} plan is deactivated, so granting it would fall back to the default. Reactivate it or pick another plan.`,
      );
    }
  }

  function checkGrant(planId: string | null, limitOverrides: object): void {
    if (planId === null && Object.keys(limitOverrides).length === 0) {
      throw validation('Grant a plan, at least one limit override, or both.');
    }
  }

  return {
    async listAdmin(userId) {
      const [version, all] = await Promise.all([
        repository.getVersion(),
        repository.listOverrides(),
      ]);
      return {
        version,
        overrides: userId ? all.filter((override) => override.userId === userId) : all,
      };
    },

    async createOverride(input) {
      const parsed = createOverrideRequestSchema.safeParse(input);
      if (!parsed.success) throw validation('Check the override fields and try again.');
      const data = parsed.data;
      checkExpiry(data.expiresAt);
      await checkPlan(data.planId);
      // Resolution is latest-created-wins with an id tiebreak, so two
      // grants in the same millisecond could resolve in id order instead
      // of grant order. Keep createdAt strictly increasing against the
      // persisted rows (not a closure counter), so the newest grant
      // always wins even across a store reopen.
      const existing = await repository.listOverrides();
      const lastCreatedMs = Math.max(
        0,
        ...existing.map((override) => new Date(override.createdAt).getTime()),
      );
      const createdMs = Math.max(now().getTime(), lastCreatedMs + 1);
      const at = new Date(createdMs).toISOString();
      const override: EntitlementOverride = {
        id: newId(),
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
        userId: data.userId,
        planId: data.planId,
        limitOverrides: data.limitOverrides,
        expiresAt: data.expiresAt,
        revokedAt: null,
      };
      await repository.saveOverride(override);
      return structuredClone(override);
    },

    async updateOverride(id, input) {
      const parsed = updateOverrideRequestSchema.safeParse(input);
      if (!parsed.success) throw validation('Check the override fields and try again.');
      const data = parsed.data;
      const override = { ...find(await repository.listOverrides(), id) };
      if (override.revokedAt !== null || override.deletedAt !== null) {
        throw conflict('That override was revoked and cannot be edited. Grant a new one instead.');
      }
      const nextPlanId = data.planId !== undefined ? data.planId : override.planId;
      const nextLimits =
        data.limitOverrides !== undefined ? data.limitOverrides : override.limitOverrides;
      const nextExpiry = data.expiresAt ?? override.expiresAt;
      checkGrant(nextPlanId, nextLimits);
      checkExpiry(nextExpiry);
      await checkPlan(nextPlanId);
      override.planId = nextPlanId;
      override.limitOverrides = nextLimits;
      override.expiresAt = nextExpiry;
      override.updatedAt = now().toISOString();
      await repository.saveOverride(override);
      return structuredClone(override);
    },

    async deleteOverride(id) {
      const override = { ...find(await repository.listOverrides(), id) };
      if (override.revokedAt !== null) return structuredClone(override);
      const at = now().toISOString();
      override.revokedAt = at;
      override.deletedAt = at;
      override.updatedAt = at;
      await repository.saveOverride(override);
      return structuredClone(override);
    },

    async preview(userId) {
      const [{ plans }, overrides, version] = await Promise.all([
        deps.plans.listAdmin(),
        repository.listOverridesForUser(userId),
        repository.getVersion(),
      ]);
      const defaultPlan = plans.find(
        (plan) => plan.isDefault && plan.isActive && plan.deletedAt === null,
      );
      if (!defaultPlan) {
        throw conflict('No active default plan is configured, so entitlements cannot resolve.');
      }
      return resolveEntitlements({
        defaultPlan,
        plansById: new Map(plans.map((plan) => [plan.id, plan])),
        overrides,
        isGuest: false,
        version,
        now: now(),
      });
    },
  };
}
