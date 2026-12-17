import type { GuestClaimEntry } from '@avuny/workout-contracts';

import { newLocalId } from './local-id';

/**
 * Guest mode (#7). A guest uses the app locally with no account. The session is
 * a local marker, not a credential: it never talks to the server, and it is
 * replaced by a real session when the guest signs up and claims their rows.
 */
export type GuestSession = { guestId: string; startedAt: string };

export interface GuestStore {
  get(): Promise<string | null>;
  set(value: string): Promise<void>;
  clear(): Promise<void>;
}

const GUEST_KEY = 'auth.guestSession';

/** Web keeps it in localStorage; native uses secure storage, like the token. */
export async function expoGuestStore(): Promise<GuestStore> {
  if (typeof window !== 'undefined' && window.localStorage) {
    return {
      get: async () => window.localStorage.getItem(GUEST_KEY),
      set: async (value) => { window.localStorage.setItem(GUEST_KEY, value); },
      clear: async () => { window.localStorage.removeItem(GUEST_KEY); },
    };
  }
  const SecureStore = await import('expo-secure-store');
  return {
    get: () => SecureStore.getItemAsync(GUEST_KEY),
    set: (value) => SecureStore.setItemAsync(GUEST_KEY, value),
    clear: () => SecureStore.deleteItemAsync(GUEST_KEY),
  };
}

export async function startGuestSession(store: GuestStore, now: Date = new Date()): Promise<GuestSession> {
  const session: GuestSession = { guestId: newLocalId(), startedAt: now.toISOString() };
  await store.set(JSON.stringify(session));
  return session;
}

export async function loadGuestSession(store: GuestStore): Promise<GuestSession | null> {
  const raw = await store.get();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GuestSession>;
    return typeof parsed.guestId === 'string' && typeof parsed.startedAt === 'string'
      ? { guestId: parsed.guestId, startedAt: parsed.startedAt }
      : null;
  } catch {
    return null;
  }
}

export async function clearGuestSession(store: GuestStore): Promise<void> {
  await store.clear();
}

/** Where the app opens: a real session or a guest gets the tabs, otherwise sign-in. */
export function entryRoute(hasSession: boolean, hasGuest: boolean): '/(tabs)/workout' | '/sign-in' {
  return hasSession || hasGuest ? '/(tabs)/workout' : '/sign-in';
}

/**
 * Where the app opens, onboarding included (issue 171).
 *
 * Onboarding is a first-run experience, so it only wins when there is nobody
 * signed in and no guest: someone who already chose to use the app - with an
 * account or with "Continue Without an Account" - has completed that choice,
 * and sending them back through it on every cold start puts their data behind
 * a screen they have to dismiss each time. The flag still gates a genuinely
 * first run, which is the case it was built for.
 */
export function entryDestination(input: {
  hasSession: boolean;
  hasGuest: boolean;
  onboardingDue: boolean;
}): '/(tabs)/workout' | '/sign-in' | '/onboarding/train' {
  const identified = input.hasSession || input.hasGuest;
  if (input.onboardingDue && !identified) return '/onboarding/train';
  return entryRoute(input.hasSession, input.hasGuest);
}

/**
 * The claim payload for rows a guest created locally. Only rows the guest owns
 * are claimed: catalog rows come from the server and are not theirs. Rows carry
 * their own type (exercises, workouts, ...), and a repeated (type, id) is sent
 * once: the endpoint answers per entry, so a duplicate would only muddle it.
 */
export function buildClaimEntries(
  rows: Array<{ type?: GuestClaimEntry['type']; id: string; updatedAt: string }>,
): GuestClaimEntry[] {
  const seen = new Set<string>();
  const entries: GuestClaimEntry[] = [];
  for (const row of rows) {
    const type = row.type ?? 'exercise';
    if (row.id.trim().length === 0 || row.updatedAt.trim().length === 0) continue;
    const key = `${type}:${row.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ type, clientId: row.id, updatedAt: row.updatedAt });
  }
  return entries;
}
