import type { Entitlements, Limit } from '@avuny/workout-contracts';
import { checkLimit, type LimitDecision } from '@avuny/workout-entitlements';

/**
 * Creation gates (Slice 7, #15 step 6): every "create one more"
 * path checks the effective entitlements through
 * `packages/entitlements` — features/limits only, never plan
 * names; a null limit is unlimited. Gates block only new creation
 * beyond the limit: after a downgrade or override expiry,
 * existing templates/workouts/custom exercises stay readable and
 * editable, and editing them never re-checks the count.
 */
export type { LimitDecision };

/** Decision for creating one more item counted against `limit`. */
export function checkCreation(
  entitlements: Entitlements,
  limit: Limit,
  currentCount: number,
): LimitDecision {
  return checkLimit(entitlements, limit, currentCount);
}

/** Stable coded refusal containers map to localised upgrade copy. */
export class EntitlementLimitError extends Error {
  readonly code = 'LIMIT_EXCEEDED' as const;
  constructor(
    readonly limit: Limit,
    readonly cap: number,
    readonly count: number,
  ) {
    super(`Limit exceeded: ${limit} allows ${cap}, already have ${count}.`);
    this.name = 'EntitlementLimitError';
  }
}

/** Throws EntitlementLimitError when one more item does not fit. */
export function assertCanCreate(
  entitlements: Entitlements,
  limit: Limit,
  currentCount: number,
): void {
  const decision = checkCreation(entitlements, limit, currentCount);
  if (!decision.allowed) {
    throw new EntitlementLimitError(decision.limit, decision.cap, decision.count);
  }
}
