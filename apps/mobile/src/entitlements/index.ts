/**
 * Entitlements module (Slice 7, #15): cached effective
 * entitlements, 7-day offline grace, guest/default fallback, and
 * creation limit gates. Import from here, not deep paths.
 */
export {
  DEFAULT_LIMITS,
  ENTITLEMENT_GRACE_MS,
  defaultEntitlements,
  resolveEffectiveEntitlements,
  type CachedEntitlements,
  type EffectiveEntitlements,
  type EffectiveEntitlementsReason,
} from './cache';
export {
  createEntitlementCacheStore,
  ENTITLEMENT_CACHE_MIGRATION_V9_SQL,
  ENTITLEMENT_CACHE_MIGRATION_VERSION,
  type EntitlementCacheDb,
  type EntitlementCacheStore,
} from './store';
export {
  refreshEntitlements,
  type EntitlementRefreshDeps,
  type EntitlementRefreshResult,
} from './api';
export {
  assertCanCreate,
  checkCreation,
  EntitlementLimitError,
  type LimitDecision,
} from './enforcement';
export {
  getLocalEntitlementStore,
  loadEffectiveEntitlements,
  refreshEntitlementsOnLaunch,
} from './local';
export { useEffectiveEntitlements } from './use-effective-entitlements';
export { upgradePromptAr } from '@avuny/workout-contracts';
export { upgradePromptEn, type UpgradePromptCopy } from '@avuny/workout-contracts';
