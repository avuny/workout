/**
 * Owner scoping for the wired containers. An injected owner always
 * wins — including an explicit `null`, which means guest. Only when
 * no owner is injected (`undefined`) does the container fall back to
 * the signed-in local session, so the app path never silently reads
 * or writes guest-owned rows for a signed-in user (agent-019 review
 * of PR #21 at `12d2c66`).
 */
export function resolveOwnerUserId(
  injectedOwnerUserId: string | null | undefined,
  sessionUserId: string | null | undefined,
): string | null {
  if (injectedOwnerUserId !== undefined) return injectedOwnerUserId;
  return sessionUserId ?? null;
}

export async function loadOwnerUserId(
  injectedOwnerUserId: string | null | undefined,
  loadSession: () => Promise<{ userId: string } | null>,
): Promise<string | null> {
  if (injectedOwnerUserId !== undefined) return injectedOwnerUserId;
  const session = await loadSession().catch(() => null);
  return resolveOwnerUserId(undefined, session?.userId);
}
