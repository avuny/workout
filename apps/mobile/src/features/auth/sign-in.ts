import { signInResponseSchema, type SignInResponse } from '@avuny/workout-contracts';

export interface LocalSession { userId: string; email: string; emailVerified: boolean; expiresAt: string; }

const API_BASE_URL =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

export type SignInResult =
  | { ok: true; data: SignInResponse }
  | { ok: false; code: string; message: string };

export async function signInWithEmail(
  identifier: string,
  password: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<SignInResult> {
  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/auth/sign-in`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier: identifier.trim().toLowerCase(), password }),
    });
  } catch {
    return { ok: false, code: 'NETWORK', message: 'Could not reach the server. Check your connection and try again.' };
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as { error?: { code?: string; message?: string } } | null)?.error;
    return { ok: false, code: error?.code ?? 'UNKNOWN', message: error?.message ?? 'Sign-in failed. Try again.' };
  }
  const parsed = signInResponseSchema.safeParse(body);
  if (!parsed.success) return { ok: false, code: 'UNKNOWN', message: 'Unexpected server response.' };
  return { ok: true, data: parsed.data };
}


/** Tabs guard decision, pure for tests: signed-in session -> tabs, else sign-in. */
export function guardRoute(session: LocalSession | null): '/(tabs)/workout' | '/sign-in' {
  return session ? '/(tabs)/workout' : '/sign-in';
}
