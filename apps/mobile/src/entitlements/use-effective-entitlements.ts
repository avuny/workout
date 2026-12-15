import type { Entitlements } from '@avuny/workout-contracts';
import { useEffect, useState } from 'react';
import { defaultEntitlements } from './cache';
import { loadEffectiveEntitlements } from './local';

/**
 * Effective entitlements for a container (Slice 7, #15): an
 * explicitly supplied value (including null = no gate, the test
 * seam) wins; otherwise the local cache/guest-default fallback
 * loads once per owner. Local read only, never the network; a
 * failed read falls back to guest/default limits rather than
 * leaving creation ungated. Null only while the first local read
 * is in flight.
 */
export function useEffectiveEntitlements(
  ownerUserId: string | null | undefined,
  supplied: Entitlements | null | undefined,
  enabled = true,
): Entitlements | null {
  const [loaded, setLoaded] = useState<Entitlements | null>(null);
  useEffect(() => {
    if (supplied !== undefined || !enabled) return;
    let cancelled = false;
    loadEffectiveEntitlements(ownerUserId)
      .catch(() => defaultEntitlements(new Date()))
      .then((entitlements) => {
        if (!cancelled) setLoaded(entitlements);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, ownerUserId, supplied]);
  return supplied !== undefined ? supplied : loaded;
}
