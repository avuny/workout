/**
 * Orval mutator (books customInstance pattern, fetch edition).
 * Generated clients call this; base URL/token/fetch can be overridden
 * per-request via options for tests and authenticated calls.
 *
 * Refresh pattern adapted from avuny/avuny-books
 * apps/mobile-app/mutator (feat/user): on a 401 from an authenticated
 * request, refresh once (single-flight: concurrent 401s share one
 * refresh, the books refresh-queue), then retry the original request
 * exactly once with the new token. Differences, deliberately: fetch
 * instead of axios/interceptors, one rotating session token instead of
 * access+refresh pair, and refresh failure returns the original 401
 * without clearing local state — offline/local access is never gated
 * by a failed refresh (Slice 1 B1). The caller owns refresh+persist
 * via `onUnauthorized`; the mutator never touches token storage.
 */
export interface MutatorOptions extends RequestInit {
  baseUrl?: string;
  token?: string;
  fetchFn?: typeof fetch;
  /**
   * Called once on a 401 to obtain a fresh token (refresh + persist).
   * Return null to give up; the original 401 is then returned as-is.
   * Omit for unauthenticated calls (sign-in, register, refresh itself)
   * so they can never trigger a refresh loop.
   */
  onUnauthorized?: () => Promise<string | null>;
}

const DEFAULT_BASE_URL =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

/** Single-flight: concurrent 401s await the same refresh (books queue). */
let inFlightRefresh: Promise<string | null> | null = null;

function refreshOnce(handler: () => Promise<string | null>): Promise<string | null> {
  inFlightRefresh ??= handler()
    .catch(() => null)
    .finally(() => {
      inFlightRefresh = null;
    });
  return inFlightRefresh;
}

async function request<T>(url: string, options: MutatorOptions, token?: string): Promise<T> {
  const { baseUrl = DEFAULT_BASE_URL, fetchFn = fetch, headers, onUnauthorized: _ignored, token: _t, ...init } = options;
  const response = await fetchFn(`${baseUrl}${url}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(headers as Record<string, string> | undefined),
    },
  });
  const data: unknown = await response.json().catch(() => null);
  return { data, status: response.status, headers: response.headers } as T;
}

export async function customInstance<T>(url: string, options: MutatorOptions = {}): Promise<T> {
  const first = await request<T>(url, options, options.token);
  const status = (first as { status?: number }).status;
  if (status !== 401 || !options.token || !options.onUnauthorized) return first;
  const fresh = await refreshOnce(options.onUnauthorized);
  if (!fresh || fresh === options.token) return first;
  // Retry the original request exactly once with the rotated token.
  return request<T>(url, options, fresh);
}
