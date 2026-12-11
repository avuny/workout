import type { SignInResponse } from '@avuny/workout-contracts';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { getLocalDb } from '../../db/client';
import { localSessions, localUsers } from '../../db/schema';
import { fetchCurrentUser, sessionAfterRevalidation, type CurrentUserResult, type LocalSession } from './sign-in';

export type { LocalSession } from './sign-in';

/** Token secrets live in secure storage, never plain SQLite. */
export interface SecureTokenStore {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
  clear(): Promise<void>;
}

export async function expoSecureTokenStore(): Promise<SecureTokenStore> {
  // expo-secure-store has no web implementation; web (capture/demo) uses
  // localStorage. Native keeps the token in secure storage.
  if (typeof window !== 'undefined' && window.localStorage) {
    const KEY = 'auth.sessionToken';
    return {
      get: async () => window.localStorage.getItem(KEY),
      set: async (token) => { window.localStorage.setItem(KEY, token); },
      clear: async () => { window.localStorage.removeItem(KEY); },
    };
  }
  const SecureStore = await import('expo-secure-store');
  const KEY = 'auth.sessionToken';
  return {
    get: () => SecureStore.getItemAsync(KEY),
    set: (token) => SecureStore.setItemAsync(KEY, token),
    clear: () => SecureStore.deleteItemAsync(KEY),
  };
}

const API_BASE_URL =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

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
    id: data.user.id, email: data.user.email, emailVerified: data.user.emailVerified,
    createdAt: now, updatedAt: now, deletedAt: null,
  }).onConflictDoUpdate({ target: localUsers.id, set: { email: data.user.email, emailVerified: data.user.emailVerified, updatedAt: now, deletedAt: null } });
  // One live local session: retire previous rows instead of accumulating them.
  await db.update(localSessions).set({ deletedAt: now, updatedAt: now })
    .where(isNull(localSessions.deletedAt));
  await db.insert(localSessions).values({
    id: newLocalId(), userId: data.user.id, expiresAt: data.session.expiresAt,
    createdAt: now, updatedAt: now, deletedAt: null,
  });
  await tokens.set(data.session.token);
  return { userId: data.user.id, email: data.user.email, emailVerified: data.user.emailVerified, expiresAt: data.session.expiresAt };
}

/** Local DB only — offline relaunch keeps signed-in access. */
export async function loadLocalSession(now: Date = new Date()): Promise<LocalSession | null> {
  const db = await getLocalDb();
  const rows = await db.select({
    userId: localUsers.id, email: localUsers.email, emailVerified: localUsers.emailVerified,
    expiresAt: localSessions.expiresAt,
  }).from(localSessions)
    .innerJoin(localUsers, eq(localSessions.userId, localUsers.id))
    .where(and(isNull(localSessions.deletedAt), gt(localSessions.expiresAt, now.toISOString())))
    .orderBy(desc(localSessions.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

/** Sign-out: revoke best-effort, always clear local session + token. Local data kept. */
export async function signOut(tokens: SecureTokenStore, fetchFn: typeof fetch = fetch, baseUrl: string = API_BASE_URL): Promise<void> {
  const token = await tokens.get();
  if (token) {
    try {
      await fetchFn(`${baseUrl}/auth/sign-out`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
    } catch { /* offline sign-out still clears locally */ }
  }
  await clearLocalSession(tokens);
}

/** Clears the local session row + stored token. Local user data is kept. */
export async function clearLocalSession(tokens: SecureTokenStore): Promise<void> {
  const db = await getLocalDb();
  const now = new Date().toISOString();
  await db.update(localSessions).set({ deletedAt: now, updatedAt: now }).where(isNull(localSessions.deletedAt));
  await tokens.clear();
}

/** Validates the stored token against the server's authenticated route. */
export async function validateRemoteSession(
  tokens: SecureTokenStore,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<CurrentUserResult> {
  const token = await tokens.get();
  if (!token) return { ok: false, code: 'UNAUTHORIZED', message: 'Sign in to continue.' };
  return fetchCurrentUser(token, fetchFn, baseUrl);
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
  const local = await loadLocalSession();
  if (!local) return { session: null, cleared: false };
  const remote = await validateRemoteSession(tokens, fetchFn, baseUrl);
  const result = sessionAfterRevalidation(local, remote);
  if (result.cleared) await clearLocalSession(tokens);
  return result;
}
