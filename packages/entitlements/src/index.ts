import type { Entitlements } from '@avuny/workout-contracts';
export const hasFeature = (e: Entitlements, f: Entitlements['features'][number]) => e.features.includes(f);
export const withinLimit = (e: Entitlements, limit: keyof Entitlements['limits'], count: number) => count < (e.limits[limit] ?? 0);
