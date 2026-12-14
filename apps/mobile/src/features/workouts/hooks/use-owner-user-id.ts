import { useEffect, useState } from 'react';
import { loadLocalSession } from '../../auth';
import { loadOwnerUserId } from '../lib/owner-user-id';

/**
 * Resolves the owner the wired containers scope by: an injected
 * owner (explicit `null` = guest) wins; otherwise the signed-in
 * local session's user. `ownerReady` stays false until the session
 * read settles so a container never loads guest rows first and then
 * swaps owners under the user.
 */
export function useOwnerUserId(
  injectedOwnerUserId: string | null | undefined,
): { ownerUserId: string | null; ownerReady: boolean } {
  const [resolved, setResolved] = useState<{
    ownerUserId: string | null;
    ownerReady: boolean;
  }>(() =>
    injectedOwnerUserId !== undefined
      ? { ownerUserId: injectedOwnerUserId, ownerReady: true }
      : { ownerUserId: null, ownerReady: false },
  );

  useEffect(() => {
    if (injectedOwnerUserId !== undefined) {
      setResolved({ ownerUserId: injectedOwnerUserId, ownerReady: true });
      return;
    }
    let cancelled = false;
    void loadOwnerUserId(undefined, loadLocalSession).then((ownerUserId) => {
      if (!cancelled) setResolved({ ownerUserId, ownerReady: true });
    });
    return () => {
      cancelled = true;
    };
  }, [injectedOwnerUserId]);

  return resolved;
}
