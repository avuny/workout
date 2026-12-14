/**
 * Memoises an async factory: concurrent callers share one in-flight
 * promise and a success is cached for the process lifetime, but a
 * rejection is not cached — the next call retries instead of
 * replaying the failure forever (agent-019 review minor on PR #21
 * `35d1f71`, where a failed DB open would have bricked every later
 * locale-store / DB access until relaunch).
 */
export function createCachedAsync<T>(
  factory: () => Promise<T>,
): () => Promise<T> {
  let cached: Promise<T> | null = null;
  return () => {
    if (!cached) {
      const attempt = factory();
      cached = attempt;
      attempt.catch(() => {
        if (cached === attempt) cached = null;
      });
    }
    return cached;
  };
}
