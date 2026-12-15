import type {
  EntitlementOverride,
  Entitlements,
  Feature,
  Limit,
  Plan,
} from '@avuny/workout-contracts';

export const hasFeature = (e: Entitlements, f: Feature): boolean =>
  e.features.includes(f);

/** True when one more item fits under the limit; null means unlimited. */
export const withinLimit = (e: Entitlements, limit: Limit, count: number): boolean => {
  const cap = e.limits[limit];
  return cap === null || count < cap;
};

export type LimitDecision =
  | { allowed: true }
  | { allowed: false; code: 'LIMIT_EXCEEDED'; limit: Limit; cap: number; count: number };

/** Gate for creating one more item counted against `limit`. */
export function checkLimit(e: Entitlements, limit: Limit, count: number): LimitDecision {
  const cap = e.limits[limit];
  if (cap === null || count < cap) return { allowed: true };
  return { allowed: false, code: 'LIMIT_EXCEEDED', limit, cap, count };
}

export type FeatureDecision =
  | { allowed: true }
  | { allowed: false; code: 'FEATURE_NOT_ENABLED'; feature: Feature };

export function checkFeature(e: Entitlements, feature: Feature): FeatureDecision {
  return hasFeature(e, feature)
    ? { allowed: true }
    : { allowed: false, code: 'FEATURE_NOT_ENABLED', feature };
}

export interface ResolveEntitlementsInput {
  /** The one active default plan (guest/Free). */
  defaultPlan: Plan;
  /** Plans an override may grant, by id; inactive/deleted plans are ignored. */
  plansById: ReadonlyMap<string, Plan>;
  /** Overrides for the user; expired/revoked/deleted ones are ignored. */
  overrides: readonly EntitlementOverride[];
  /** True when there is no signed-in user: guests get the default plan. */
  isGuest: boolean;
  /** Config version counter, bumped on every plan/override mutation. */
  version: number;
  now: Date;
}

/**
 * Resolve effective entitlements. Guests and signed-in users without an
 * active override get the default plan. An active override grants its plan
 * (when set and still active) with its limit overrides layered on top;
 * when several overrides are active the latest created wins. Plan slugs
 * are carried for display only and never branched on.
 */
export function resolveEntitlements(input: ResolveEntitlementsInput): Entitlements {
  const { defaultPlan, plansById, overrides, isGuest, version, now } = input;
  const issuedAt = now.toISOString();

  const active = isGuest
    ? []
    : overrides
        .filter(
          (o) =>
            o.deletedAt === null &&
            o.revokedAt === null &&
            new Date(o.expiresAt).getTime() > now.getTime(),
        )
        // Latest created wins; identical createdAt (same-millisecond
        // grants) tie-breaks deterministically on updatedAt, then id,
        // so resolution never depends on repository row order.
        .sort(
          (a, b) =>
            a.createdAt.localeCompare(b.createdAt) ||
            a.updatedAt.localeCompare(b.updatedAt) ||
            a.id.localeCompare(b.id),
        );
  const override = active[active.length - 1];

  if (!override) {
    return {
      plan: defaultPlan.slug,
      planId: defaultPlan.id,
      features: [...defaultPlan.features],
      limits: { ...defaultPlan.limits },
      expiresAt: null,
      version,
      issuedAt,
      source: isGuest ? 'guest' : 'default',
    };
  }

  const granted = override.planId ? plansById.get(override.planId) : undefined;
  const base =
    granted && granted.isActive && granted.deletedAt === null ? granted : defaultPlan;
  return {
    plan: base.slug,
    planId: base.id,
    features: [...base.features],
    limits: { ...base.limits, ...override.limitOverrides },
    expiresAt: override.expiresAt,
    version,
    issuedAt,
    source: 'override',
  };
}
