/**
 * Orval mutator (books customInstance pattern, fetch edition).
 * Generated clients call this; base URL/token/fetch can be overridden
 * per-request via options for tests and authenticated calls.
 */
export interface MutatorOptions extends RequestInit {
  baseUrl?: string;
  token?: string;
  fetchFn?: typeof fetch;
}

const DEFAULT_BASE_URL =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

export async function customInstance<T>(url: string, options: MutatorOptions = {}): Promise<T> {
  const { baseUrl = DEFAULT_BASE_URL, token, fetchFn = fetch, headers, ...init } = options;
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
