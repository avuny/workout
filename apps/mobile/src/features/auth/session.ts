import type { SignInResponse } from '@avuny/workout-contracts';
import type { LocalSession } from './sign-in';
export type { LocalSession } from './sign-in';
import { desc, eq, isNull } from 'drizzle-orm';
import { getLocalDb } from '../../db/client';
import { localSessions, localUsers } from '../../db/schema';

/** Token secrets live in secure storage, never plain SQLite. */
export interface SecureTokenStore {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
  clear(): Promise<void>;
}

export async function expoSecureTokenStore(): Promise<SecureTokenStore> {
  const SecureStore = await import('expo-secure-store');
  const KEY = 'auth.sessionToken';
  return {
    get: () => SecureStore.getItemAsync(KEY),
    set: (token) => SecureStore.setItemAsync(KEY, token),
    clear: () => SecureStore.deleteItemAsync(KEY),
  };
}

const API_BASE_URL =
  (globalThis as { proceen goes to secure storage. */
export async function persistSession(data: SignInResponse, tokens: SecureTokenStore): Promise<LocalSession> {
  const db = await getLocalDb();
  const now = new Date().toISOString();
  await db.insert(localUsers).values({
    id: data.user.id, email: data.user.email, emailVerified: data.user.emailVerified,
    createdAt: now, updatedAt: now, deletedAt: null,
  }).onConflictDoUpdate({ target: localUsers.id, set: { email: data.user.email, emailVerified: data.user.emailVerified, updatedAt: now, deletedAt: null } });
  await db.insert(localSessions).values({
    id: newLocalId(), userId: data.user.id, expiresAt: data.session.expiresAt,
    createdAt: now, updatedAt: now, deletedAt: null,
  });
  await tokens.set(data.session.token);
  return { userId: data.user.id, email: data.user.email, emailVerified: data.user.emailVerified, expiresAt: data.session.expiresAt };
}

/**
 * Reads the current session from the local DB only — no network, so an
 * offline relaunch keeps access. Expired sessions never block local data
 * already on device; they only require sign-in for new server calls.
 */
export async function loadLocalSession(): Promise<LocalSession | null> {
  const db = await getLocalDb();
  const rows = await db.select({
    userId: localUsers.id, email: localUsers.email, emailVerified: localUsers.emailVerified,
    expiresAt: localSessions.expiresAt,
  }).from(localSessions)
    .innerJoin(localUsers, eq(localSessions.userId, localUsers.id))
    .where(isNull(localSessions.deletedAt))
    .orderBy(desc(localSessions.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

/** Sign-out: revoke server-side best-effort, always clear local session + token. Local data is kept. */
export async function signOut(tokens: SecureTokenStore, fetchFn: typeof fetch = fetch, baseUrl: string = API_BASE_URL): Promise<void> {
  const token = await tokens.get();
  if (token) {
    try {
      await fetchFn(`${baseUrl}/auth/sign-out`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
    } catch { /* offline sign-out still clears locally */ }
  }
  const db = await getLocalDb();
  const now = new Date().toISOString();
  await db.update(localSessions).set({ deletedAt: now, updatedAt: now }).where(isNull(localSessions.deletedAt));
  await tokens.clear();
}

