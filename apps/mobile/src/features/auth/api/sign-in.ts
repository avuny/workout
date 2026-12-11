import {
  currentUserResponseSchema,
  signInResponseSchema,
  type CurrentUserResponse,
  type SignInResponse,
} from '@avuny/workout-contracts';
import {
  getCurrentUser,
  signIn as signInRequest,
  refreshSession as refreshSessionRequest,
  signOut as signOutRequest,
} from '../../../api/generated';
import type { MutatorOptions } from '../../../api/mutator';

export interface LocalSession { userId: string; email: string; username?: string | null; emailVerified: boolean; expiresAt: string; }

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
  let response: { data: unknown; status: number };
  try {
    response = await signInRequest(
      { identifier: identifier.trim().toLowerCase(), password },
      { fetchFn, baseUrl } as MutatorOptions as RequestInit);
  } catch {
    return { ok: false, code: 'NETWORK', message: 'Could not reach the server. Check your connection and try again.' };
  }
  if (response.status < 200 || response.status >= 300) {
    const error = (response.data as { error?: { code?: string; message?: string } } | null)?.error;
    return { ok: false, code: error?.code ?? 'UNKNOWN', message: error?.message ?? 'Sign-in failed. Try again.' };
  }
  const parsed = signInResponseSchema.safeParse(response.data);
  if (!parsed.success) return { ok: false, code: 'UNKNOWN', message: 'Unexpected server response.' };
  return { ok: true, data: parsed.data };
}


/** True only for a session that has not yet expired. */
export function isSessionActive(session: LocalSession | null, now: Date = new Date()): boolean {
  return session !== null && new Date(session.expiresAt).getTime() > now.getTime();
}

/** Tabs guard: unexpired local session -> tabs, else sign-in. */
/**
 * Tabs guard (Codex B1): a local session grants offline access to local data
 * even after the 30-day server credential expires. Expiry only gates
 * server-backed operations, which re-authenticate when online.
 */
export function guardRoute(
  session: LocalSession | null,
): '/(tabs)/workout' | '/sign-in' {
  return session ? '/(tabs)/workout' : '/sign-in';
}

/** True when the server credential has expired but local access continues. */
export function isCredentialExpired(session: LocalSession | null, now: Date = new Date()): boolean {
  return session !== null && !isSessionActive(session, now);
}

/** Refresh window: silently rotate inside the last 7 days of the credential. */
export const REFRESH_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export function shouldRefreshSession(session: LocalSession | null, now: Date = new Date()): boolean {
  if (!session) return false;
  const msLeft = new Date(session.expiresAt).getTime() - now.getTime();
  return msLeft > 0 && msLeft <= REFRESH_WINDOW_MS;
}

/** POST /auth/refresh via generated client. Failure never gates local access. */
export async function refreshRemoteSession(
  token: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<SignInResult> {
  let response: { data: unknown; status: number };
  try {
    response = await refreshSessionRequest(
      { fetchFn, baseUrl, token } as MutatorOptions as RequestInit);
  } catch {
    return { ok: false, code: 'NETWORK', message: 'Could not reach the server.' };
  }
  if (response.status < 200 || response.status >= 300) {
    const error = (response.data as { error?: { code?: string; message?: string } } | null)?.error;
    return { ok: false, code: error?.code ?? 'UNKNOWN', message: error?.message ?? 'Refresh failed.' };
  }
  const parsed = signInResponseSchema.safeParse(response.data);
  if (!parsed.success) return { ok: false, code: 'UNKNOWN', message: 'Unexpected server response.' };
  return { ok: true, data: parsed.data };
}

export type CurrentUserResult =
  | { ok: true; data: CurrentUserResponse }
  | { ok: false; code: string; message: string };

/** Sends the stored session token to the authenticated /auth/me route (generated client). */
export async function fetchCurrentUser(
  token: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
  onUnauthorized?: () => Promise<string | null>,
): Promise<CurrentUserResult> {
  let response: { data: unknown; status: number };
  try {
    response = await getCurrentUser({ fetchFn, baseUrl, token, onUnauthorized } as MutatorOptions as RequestInit);
  } catch {
    return { ok: false, code: 'NETWORK', message: 'Could not reach the server.' };
  }
  if (response.status < 200 || response.status >= 300) {
    const error = (response.data as { error?: { code?: string; message?: string } } | null)?.error;
    return {
      ok: false,
      code: error?.code ?? 'UNKNOWN',
      message: error?.message ?? 'Session check failed. Try again.',
    };
  }
  const parsed = currentUserResponseSchema.safeParse(response.data);
  if (!parsed.success) return { ok: false, code: 'UNKNOWN', message: 'Unexpected server response.' };
  return { ok: true, data: parsed.data };
}

/** Revalidation decision: only a server UNAUTHORIZED ends local access. */
export function sessionAfterRevalidation(
  local: LocalSession | null,
  remote: CurrentUserResult,
  now: Date = new Date(),
): { session: LocalSession | null; cleared: boolean } {
  if (!local) return { session: null, cleared: false };
  if (!remote.ok && remote.code === 'UNAUTHORIZED') {
    // Expired credential: keep local/offline access (B1); re-auth only for
    // server operations. Revoked-but-unexpired: access ends.
    if (isCredentialExpired(local, now)) return { session: local, cleared: false };
    return { session: null, cleared: true };
  }
  return { session: local, cleared: false };
}

/** Remote sign-out: confirmed only on an OK response; HTTP failures are not success. */
export async function revokeRemoteSession(
  token: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<boolean> {
  try {
    const response = await signOutRequest(
      { fetchFn, baseUrl, token } as MutatorOptions as RequestInit);
    return response.status >= 200 && response.status < 300;
  } catch {
    return false;
  }
}
