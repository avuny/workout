import { entitlementsSchema, type Entitlements } from '@avuny/workout-contracts';
import { resolveEntitlements } from '@avuny/workout-entitlements';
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
  }
}

export interface EntitlementsService {
  /** Effective entitlements; `userId: null` is a guest (default plan). */
  getEntitlements(userId: string | null): Promise<Entitlements>;
}

export function createEntitlementsService(deps: {
  repository: EntitlementsRepository;
  now?: () => Date;
}): EntitlementsService {
  const now = deps.now ?? (() => new Date());
  return {
    async getEntitlements(userId) {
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
    },
  };
}
