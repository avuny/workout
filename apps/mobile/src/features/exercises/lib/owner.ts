/**
 * Owner scoping for the Exercises container, matching the fleet shape
 * (PR #21 `lib/owner-user-id.ts`, PR #22 `lib/owner.ts`): an injected
 * owner always wins — including an explicit `null`, which means guest
 * and must not read the session. Only when no owner is injected
 * (`undefined`) does the container fall back to the signed-in local
 * session, so custom rows are never scoped to the wrong account.
 */
export async function loadOwnerUserId(
  injectedOwnerUserId: string | null | undefined,
  loadSession: () => Promise<{ userId: string } | null>,
): Promise<string | null> {
  if (injectedOwnerUserId !== undefined) return injectedOwnerUserId;
  const session = await loadSession().catch(() => null);
  return session?.userId ?? null;
}
