/**
 * Single-flight guard for container actions that must not fire twice
 * from a double-tap while the first call is still persisting (picker
 * select, discard confirm — agent-019 review of PR #21 at `c160755`;
 * start and finish, same double-tap class).
 * The busy flag flips synchronously, unlike React state, so a second
 * tap in the same tick is dropped rather than queued: queueing a
 * duplicate discard would surface a status-guard error after the
 * first succeeded. The guard releases when the action settles, so a
 * failed action can be retried.
 */
export function createSingleFlight(): <T>(
  action: () => Promise<T>,
) => Promise<T | undefined> {
  let inFlight = false;
  return async (action) => {
    if (inFlight) return undefined;
    inFlight = true;
    try {
      return await action();
    } finally {
      inFlight = false;
    }
  };
}
