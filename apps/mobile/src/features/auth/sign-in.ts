import {
  currentUserResponseSchema,
  signInResponseSchema,
  type CurrentUserResponse,
  type SignInResponse,
} from '@avuny/workout-contracts';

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


/** True only for a session that has not yet expired. */
export function isSessionActive(session: LocalSession | null, now: Date = new Date()): boolean {
  return session !== null && new Date(session.expiresAt).getTime() > now.getTime();
}

/** Tabs guard: unexpired local session -> tabs, else sign-in. */
export function guardRoute(
  session: LocalSession | null,
  now: Date = new Date(),
): '/(tabs)/workout' | '/sign-in' {
  return isSessionActive(session, now) ? '/(tabs)/workout' : '/sign-in';
}

export type CurrentUserResult =
  | { ok: true; data: CurrentUserResponse }
  | { ok: false; code: string; message: string };

/** Sends the stored session token to the authenticated /auth/me route. */
export async function fetchCurrentUser(
  token: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<CurrentUserResult> {
  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
    });
  } catch {
    return { ok: false, code: 'NETWORK', message: 'Could not reach the server.' };
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as { error?: { code?: string; message?: string } } | null)?.error;
    return {
      ok: false,
      code: error?.code ?? 'UNKNOWN',
      message: error?.message ?? 'Session check failed. Try again.',
    };
  }
  const parsed = currentUserResponseSchema.safeParse(body);
  if (!parsed.success) return { ok: false, code: 'UNKNOWN', message: 'Unexpected server response.' };
  return { ok: true, data: parsed.data };
}

/** Revalidation decision: only a server UNAUTHORIZED ends local access. */
export function sessionAfterRevalidation(
  local: LocalSession | null,
  remote: CurrentUserResult,
): { session: LocalSession | null; cleared: boolean } {
  if (!local) return { session: null, cleared: false };
  if (!remote.ok && remote.code === 'UNAUTHORIZED') return { session: null, cleared: true };
  return { session: local, cleared: false };
}
