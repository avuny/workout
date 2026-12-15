import type { Entitlements, Limits } from '@avuny/workout-contracts';

/**
 * Mobile entitlement cache policy (Slice 7, #15 step 6).
 *
 * The server resolves effective entitlements (`GET /entitlements`);
 * the device caches the last payload it received and gates creation
 * on its features/limits — never on the plan slug, which is display
 * only. Guests get the default (Free) entitlements. Offline, the
 * cached payload keeps applying for a 7-day grace period measured
 * from the last successful fetch/revalidation; past grace (or once
 * an override's `expiresAt` passes, or when the cached row belongs
 * to a different owner than the current session) the device falls
 * back conservatively to the seeded guest/default limits instead
 * of locking the user out of their data: existing rows stay
 * readable and editable, only new creation beyond the default
 * limits is blocked until the next successful refresh.
 */

/** Offline grace: last-known entitlements apply for 7 days. */
export const ENTITLEMENT_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Seeded default (guest/Free) limits, mirroring the server seed
 * behind `GET /entitlements`. Used before the first fetch and as
 * the conservative past-grace fallback; a fetched payload always
 * wins over these, so admin edits to the default plan take effect
 * on the next refresh without an app release.
 */
export const DEFAULT_LIMITS: Limits = {
  'max-templates': 3,
  'max-exercises-per-workout': 10,
  'max-custom-exercises': 5,
};

/** Guest/default entitlements: no features, seeded default limits. */
export function defaultEntitlements(now: Date): Entitlements {
  return {
    // Display slug only; enforcement reads features/limits.
    plan: 'free',
    planId: null,
    features: [],
    limits: { ...DEFAULT_LIMITS },
    expiresAt: null,
    version: 0,
    issuedAt: now.toISOString(),
    source: 'guest',
  };
}

/** One cached payload plus when/whom it was fetched for. */
export interface CachedEntitlements {
  entitlements: Entitlements;
  /** Owner the payload was fetched for; null = guest. */
  ownerUserId: string | null;
  /** ISO time of the last successful fetch or 304 revalidation. */
  fetchedAt: string;
  /** ETag from the last 200, for conditional refresh; null if none. */
  etag: string | null;
}

export type EffectiveEntitlementsReason =
  | 'cache'
  | 'no-cache'
  | 'owner-mismatch'
  | 'expired'
  | 'past-grace';

export interface EffectiveEntitlements {
  entitlements: Entitlements;
  reason: EffectiveEntitlementsReason;
}

/**
 * What the device should enforce right now for `ownerUserId`
 * (null = guest). A cached payload applies only to the owner it
 * was fetched for — one account's override never leaks to a guest
 * or another account on a shared device — and only until its
 * override expiry or the end of the 7-day offline grace,
 * whichever comes first. Every fallback is the guest/default
 * entitlements, never a lockout.
 */
export function resolveEffectiveEntitlements(
  cached: CachedEntitlements | null,
  ownerUserId: string | null,
  now: Date,
): EffectiveEntitlements {
  if (!cached) {
    return { entitlements: defaultEntitlements(now), reason: 'no-cache' };
  }
  if (cached.ownerUserId !== ownerUserId) {
    return {
      entitlements: defaultEntitlements(now),
      reason: 'owner-mismatch',
    };
  }
  const { entitlements } = cached;
  if (
    entitlements.expiresAt !== null &&
    new Date(entitlements.expiresAt).getTime() <= now.getTime()
  ) {
    return { entitlements: defaultEntitlements(now), reason: 'expired' };
  }
  const fetchedAt = new Date(cached.fetchedAt).getTime();
  // A backwards device clock must not extend or void the grace:
  // an unparseable/future fetchedAt is treated as just-fetched.
  const ageMs = Number.isNaN(fetchedAt)
    ? 0
    : Math.max(0, now.getTime() - fetchedAt);
  if (ageMs > ENTITLEMENT_GRACE_MS) {
    return { entitlements: defaultEntitlements(now), reason: 'past-grace' };
  }
  return { entitlements, reason: 'cache' };
}
