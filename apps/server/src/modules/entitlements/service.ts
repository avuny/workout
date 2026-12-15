import {
  entitlementsSchema,
  type Entitlements,
  type Limit,
} from '@avuny/workout-contracts';
import { checkLimit, resolveEntitlements } from '@avuny/workout-entitlements';
import type { EntitlementsRepository } from './repository';

/**
 * Domain-tier entitlements service (Slice 7, #15): resolution rules
 * live in `packages/entitlements`; this layer loads plans/overrides,
 * picks the one active default plan, and validates the payload
 * against the contract before it leaves the server. Plan slugs are
 * carried for display only — nothing branches on them.
 */
export class EntitlementsServiceError extends Error {
  readonly code = 'ENTITLEMENTS_NOT_CONFIGURED' as const;
  readonly status = 500 as const;
  constructor() {
    super('Entitlements are not configured: no active default plan.');
    this.name = 'EntitlementsServiceError';
  }
}

/**
 * Typed over-limit rejection from the write guard below. Carries the
 * stable fields a route maps straight onto the shared
 * `{ error: { code, message, ... } }` body via {@link toErrorBody};
 * `status` is the HTTP status to answer with.
 */
export class LimitExceededError extends Error {
  readonly code = 'LIMIT_EXCEEDED' as const;
  readonly status = 403 as const;
  constructor(
    readonly limit: Limit,
    readonly cap: number,
    readonly count: number,
  ) {
    super(`Limit exceeded: ${limit} allows ${cap}, already at ${count}.`);
    this.name = 'LimitExceededError';
  }

  /** Stable error body, matching the `{ error: { code, message } }` convention. */
  toErrorBody(): {
    error: {
      code: 'LIMIT_EXCEEDED';
      message: string;
      limit: Limit;
      cap: number;
      count: number;
    };
  } {
    return {
      error: {
        code: this.code,
        message: this.message,
        limit: this.limit,
        cap: this.cap,
        count: this.count,
      },
    };
  }
}

export interface EntitlementsService {
  /** Effective entitlements; `userId: null` is a guest (default plan). */
  getEntitlements(userId: string | null): Promise<Entitlements>;
  /**
   * Server-side write guard (#15 slice 7): resolves the caller's
   * effective entitlements (guest = default plan, active overrides
   * layered on top, expired/revoked ignored) and throws
   * {@link LimitExceededError} when one more item counted against
   * `limit` would exceed the cap (`currentCount` is how many the
   * caller already has; a `null` cap is unlimited). Resolves when
   * the write fits.
   *
   * There is no server write route for templates, custom exercises
   * or workouts yet — the sync push endpoint (#16 remainder) is the
   * binding point and must call this before accepting a create, so
   * a client that ignores its cached entitlements is still refused
   * server-side. Until that endpoint exists this guard is proven by
   * tests only; no live write rejection is claimed.
   */
  assertWithinLimit(
    userId: string | null,
    limit: Limit,
    currentCount: number,
  ): Promise<void>;
}

export function createEntitlementsService(deps: {
  repository: EntitlementsRepository;
  now?: () => Date;
}): EntitlementsService {
  const now = deps.now ?? (() => new Date());

  async function getEntitlements(userId: string | null): Promise<Entitlements> {
    const plans = await deps.repository.listPlans();
    const defaultPlan = plans.find(
      (p) => p.isDefault && p.isActive && p.deletedAt === null,
    );
    if (!defaultPlan) throw new EntitlementsServiceError();
    const overrides =
      userId === null ? [] : await deps.repository.listOverridesForUser(userId);
    const resolved = resolveEntitlements({
      defaultPlan,
      plansById: new Map(plans.map((p) => [p.id, p])),
      overrides,
      isGuest: userId === null,
      version: await deps.repository.getVersion(),
      now: now(),
    });
    return entitlementsSchema.parse(resolved);
  }

  return {
    getEntitlements,
    async assertWithinLimit(userId, limit, currentCount) {
      if (!Number.isInteger(currentCount) || currentCount < 0) {
        // Caller bug, not a plan state: fail loud rather than let a
        // negative/NaN count slip under every cap.
        throw new RangeError(
          `currentCount must be a non-negative integer, got ${currentCount}.`,
        );
      }
      const entitlements = await getEntitlements(userId);
      const decision = checkLimit(entitlements, limit, currentCount);
      if (!decision.allowed) {
        throw new LimitExceededError(decision.limit, decision.cap, decision.count);
      }
    },
  };
}
