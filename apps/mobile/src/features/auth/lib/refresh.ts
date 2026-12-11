/**
 * Shared token-keyed single-flight for session refresh (Codex blocker 1).
 *
 * Proactive refresh (inside the 7-day window, from launch/foreground
 * revalidation) and on-401 refresh (mutator) must go through the same
 * path: three revalidation callers can fire on one launch, and the
 * server compare-and-set correctly lets only one rotation win. Without
 * sharing, the CAS losers saw 401, classified the session as revoked,
 * and could clear the freshly rotated local session.
 *
 * Keyed by the token being rotated: concurrent callers with the same
 * token share one refresh; a caller holding a different (newer) token
 * refreshes independently. The entry is dropped once settled, so a
 * late 401 after settlement starts a fresh attempt — callers must
 * re-read token storage first (see tokenAfterCasLoss) because another
 * caller may already have rotated and persisted a replacement.
 */
const inFlightByToken = new Map<string, Promise<unknown>>();

export function singleFlightByToken<T>(token: string, run: () => Promise<T>): Promise<T> {
  const existing = inFlightByToken.get(token) as Promise<T> | undefined;
  if (existing) return existing;
  const promise = run().finally(() => {
    if (inFlightByToken.get(token) === promise) inFlightByToken.delete(token);
  });
  inFlightByToken.set(token, promise);
  return promise;
}

/**
 * After a refresh 401 (CAS loss or revocation), re-read secure storage:
 * if the stored token changed, another caller already rotated it and
 * the session is alive — return the replacement instead of treating
 * the session as revoked. Same/absent token means genuinely revoked.
 */
export async function tokenAfterCasLoss(
  originalToken: string,
  readStoredToken: () => Promise<string | null>,
): Promise<string | null> {
  const current = await readStoredToken();
  return current && current !== originalToken ? current : null;
}
