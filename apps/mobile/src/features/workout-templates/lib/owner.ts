/**
 * Owner resolution for the Quick start container (Slice 6, #14).
 * An injected owner wins verbatim — explicit `null` stays
 * guest-local. When nothing is injected (`undefined`, the app
 * path from the Workout tab route), the signed-in local-session
 * owner is used so My Templates never reads guest rows for a
 * signed-in user (agent-020 mount note, PR #22 comment
 * 7672248766; same class as agent-019's PR #21 finding). No
 * session means guest-local. Local DB only, never the network.
 */
export async function resolveWorkoutTemplateOwner(
  injected: string | null | undefined,
  loadSession: () => Promise<{ userId: string } | null>,
): Promise<string | null> {
  if (injected !== undefined) return injected;
  const session = await loadSession();
  return session?.userId ?? null;
}
