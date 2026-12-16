import type { SignInResponse } from '@avuny/workout-contracts';
import { desc, eq, isNull } from 'drizzle-orm';
import { getLocalDb } from '../../../db/client';
import { localSessions, localUsers } from '../../../db/schema';
import { fetchCurrentUser, isCredentialExpired, refreshRemoteSession, revokeRemoteSession, sessionAfterRevalidation, shouldRefreshSession, type CurrentUserResult, type LocalSession, type SignInResult } from '../api/sign-in';
import { singleFlightByToken, tokenAfterCasLoss } from './refresh';
import { API_BASE_URL } from '../../../api/config';

export type { LocalSession } from '../api/sign-in';

/** Token secrets live in secure storage, never plain SQLite. */
export interface SecureTokenStore {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
  clear(): Promise<void>;
  /** Token whose server revocation is unconfirmed; retried on revalidation. */
  getPendingRevocation(): Promise<string | null>;
  setPendingRevocation(token: string | null): Promise<void>;
}

export async function expoSecureTokenStore(): Promise<SecureTokenStore> {
  // WARNING: web has no consumer target; localStorage is JS-readable and
  // exists only for capture/demo. Never ship this path to users without an
  // HttpOnly-cookie session design. Native uses secure storage.
  if (typeof window !== 'undefined' && window.localStorage) {
    const KEY = 'auth.sessionToken';
    const PENDING = 'auth.pendingRevocation';
    return {
      get: async () => window.localStorage.getItem(KEY),
      set: async (token) => { window.localStorage.setItem(KEY, token); },
      clear: async () => { window.localStorage.removeItem(KEY); },
      getPendingRevocation: async () => window.localStorage.getItem(PENDING),
      setPendingRevocation: async (token) => {
        if (token) window.localStorage.setItem(PENDING, token);
        else window.localStorage.removeItem(PENDING);
      },
    };
  }
  const SecureStore = await import('expo-secure-store');
  const KEY = 'auth.sessionToken';
  const PENDING = 'auth.pendingRevocation';
  return {
    get: () => SecureStore.getItemAsync(KEY),
    set: (token) => SecureStore.setItemAsync(KEY, token),
    clear: () => SecureStore.deleteItemAsync(KEY),
    getPendingRevocation: () => SecureStore.getItemAsync(PENDING),
    setPendingRevocation: async (token) => {
      if (token) await SecureStore.setItemAsync(PENDING, token);
      else await SecureStore.deleteItemAsync(PENDING);
    },
  };
}


function newLocalId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Persists user + session rows locally; token goes to secure storage. */
export async function persistSession(data: SignInResponse, tokens: SecureTokenStore): Promise<LocalSession> {
  const db = await getLocalDb();
  const now = new Date().toISOString();
  await db.insert(localUsers).values({
    id: data.user.id, email: data.user.email, username: data.user.username, emailVerified: data.user.emailVerified,
    createdAt: now, updatedAt: now, deletedAt: null,
  }).onConflictDoUpdate({ target: localUsers.id, set: { email: data.user.email, username: data.user.username, emailVerified: data.user.emailVerified, updatedAt: now, deletedAt: null } });
  // One live local session: retire previous rows instead of accumulating them.
  await db.update(localSessions).set({ deletedAt: now, updatedAt: now })
    .where(isNull(localSessions.deletedAt));
  await db.insert(localSessions).values({
    id: newLocalId(), userId: data.user.id, expiresAt: data.session.expiresAt,
    createdAt: now, updatedAt: now, deletedAt: null,
  });
  await tokens.set(data.session.token);
  return { userId: data.user.id, email: data.user.email, username: data.user.username, emailVerified: data.user.emailVerified, expiresAt: data.session.expiresAt };
}

/** Local DB only — offline relaunch keeps signed-in access. */
export async function loadLocalSession(): Promise<LocalSession | null> {
  const db = await getLocalDb();
  // No expiry filter (B1): expired server credential still opens local data.
  const rows = await db.select({
    userId: localUsers.id, email: localUsers.email, username: localUsers.username,
    emailVerified: localUsers.emailVerified, expiresAt: localSessions.expiresAt,
  }).from(localSessions)
    .innerJoin(localUsers, eq(localSessions.userId, localUsers.id))
    .where(isNull(localSessions.deletedAt))
    .orderBy(desc(localSessions.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

/** Sign-out: revoke best-effort, always clear local session + token. Local data kept. */
export async function signOut(
  tokens: SecureTokenStore, fetchFn: typeof fetch = fetch, baseUrl: string = API_BASE_URL,
): Promise<{ serverRevoked: boolean }> {
  const token = await tokens.get();
  let serverRevoked = true;
  if (token) {
    serverRevoked = await revokeRemoteSession(token, fetchFn, baseUrl);
    // Unconfirmed revocation is queued securely and retried; local sign-out
    // still completes and local data is kept.
    await tokens.setPendingRevocation(serverRevoked ? null : token);
  }
  await clearLocalSession(tokens);
  return { serverRevoked };
}

/** Clears the local session row + stored token. Local user data is kept. */
export async function clearLocalSession(tokens: SecureTokenStore): Promise<void> {
  const db = await getLocalDb();
  const now = new Date().toISOString();
  await db.update(localSessions).set({ deletedAt: now, updatedAt: now }).where(isNull(localSessions.deletedAt));
  await tokens.clear();
}


type SharedRefresh =
  | { ok: true; session: LocalSession; token: string }
  | { ok: false; code: string; message: string };

/**
 * The one refresh path for proactive and on-401 callers alike
 * (Codex blocker 1): token-keyed single-flight, persist on success.
 * On a CAS-loser 401, re-read secure storage — a changed token means
 * another caller already rotated it and the session is alive.
 */
async function refreshShared(
  token: string,
  tokens: SecureTokenStore,
  fetchFn: typeof fetch,
  baseUrl: string,
): Promise<SharedRefresh> {
  const result = await singleFlightByToken(token, async (): Promise<SharedRefresh> => {
    const refreshed: SignInResult = await refreshRemoteSession(token, fetchFn, baseUrl);
    if (!refreshed.ok) return refreshed;
    const session = await persistSession(refreshed.data, tokens);
    return { ok: true, session, token: refreshed.data.session.token };
  });
  if (!result.ok && result.code === 'UNAUTHORIZED') {
    const replacement = await tokenAfterCasLoss(token, () => tokens.get());
    if (replacement) {
      const session = await loadLocalSession();
      if (session) return { ok: true, session, token: replacement };
    }
  }
  return result;
}

/**
 * Mutator `onUnauthorized` handler for authenticated callers
 * outside auth (e.g. the sync transport, #16): refresh+persist
 * after a 401 on `staleToken` through the one shared refresh
 * path, returning the fresh token or null to give up. A token
 * another caller already rotated is returned as-is (CAS-loser
 * re-read in refreshShared); local state is never cleared here —
 * offline/local access is not gated by a failed refresh.
 */
export async function refreshSessionToken(
  tokens: SecureTokenStore,
  staleToken: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<string | null> {
  const refreshed = await refreshShared(staleToken, tokens, fetchFn, baseUrl);
  return refreshed.ok ? refreshed.token : null;
}

/** Validates the stored token against the server's authenticated route. */
export async function validateRemoteSession(
  tokens: SecureTokenStore,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<CurrentUserResult> {
  const token = await tokens.get();
  if (!token) return { ok: false, code: 'UNAUTHORIZED', message: 'Sign in to continue.' };
  // Mutator 401 path (avuny-books pattern): single-flight refresh +
  // persist rotated session, then the original /auth/me retries once.
  return fetchCurrentUser(token, fetchFn, baseUrl, async () => {
    const refreshed = await refreshShared(token, tokens, fetchFn, baseUrl);
    return refreshed.ok ? refreshed.token : null;
  });
}

export interface RevalidationResult {
  session: LocalSession | null;
  /** True when a local session existed but the server rejected it (revoked/expired). */
  cleared: boolean;
}

/**
 * Launch/foreground revalidation: local session decides offline access, but a
 * server UNAUTHORIZED (revoked/expired) clears local state so access ends.
 * Network/unknown failures keep the local session (offline-first).
 */
export async function revalidateLocalSession(
  tokens: SecureTokenStore,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<RevalidationResult> {
  const pending = await tokens.getPendingRevocation();
  if (pending && (await revokeRemoteSession(pending, fetchFn, baseUrl))) {
    await tokens.setPendingRevocation(null);
  }
  const local = await loadLocalSession();
  if (!local) return { session: null, cleared: false };
  // Expired credential: local-only mode, no server call needed (B1).
  if (isCredentialExpired(local)) return { session: local, cleared: false };
  const token = await tokens.get();
  // Silent refresh inside the last 7 days: rotate before expiry so the
  // user is never bounced to sign-in while active. Failure (offline etc.)
  // keeps the current session and local access untouched.
  if (token && shouldRefreshSession(local)) {
    const refreshed = await refreshShared(token, tokens, fetchFn, baseUrl);
    if (refreshed.ok) return { session: refreshed.session, cleared: false };
    if (refreshed.code !== 'UNAUTHORIZED') return { session: local, cleared: false };
    // UNAUTHORIZED inside the window = revoked: fall through to /auth/me
    // decision, which clears revoked-but-unexpired sessions.
  }
  const remote = await validateRemoteSession(tokens, fetchFn, baseUrl);
  if (!remote.ok && remote.code === 'UNAUTHORIZED' && token && !shouldRefreshSession(local)) {
    // On-401 refresh attempt (e.g. clock skew): one rotation try before
    // treating the session as revoked. Still failing -> clear below.
    const refreshed = await refreshShared(token, tokens, fetchFn, baseUrl);
    if (refreshed.ok) return { session: refreshed.session, cleared: false };
  }
  const result = sessionAfterRevalidation(local, remote);
  if (result.cleared && token) {
    // Late 401 after a winning rotation settled: if storage now holds a
    // different token, another caller rotated it — never clear that.
    const replacement = await tokenAfterCasLoss(token, () => tokens.get());
    if (replacement) return { session: await loadLocalSession(), cleared: false };
  }
  if (result.cleared) await clearLocalSession(tokens);
  return result;
}
