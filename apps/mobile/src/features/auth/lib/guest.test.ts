import { describe, expect, it } from 'vitest';
import {
  buildClaimEntries,
  clearGuestSession,
  entryDestination,
  entryRoute,
  loadGuestSession,
  startGuestSession,
  type GuestStore,
} from './guest';

function memoryStore(): GuestStore & { value: string | null } {
  const store = {
    value: null as string | null,
    async get() { return store.value; },
    async set(v: string) { store.value = v; },
    async clear() { store.value = null; },
  };
  return store;
}

describe('guest mode (#7)', () => {

  it('starts a guest session on a platform with no crypto.randomUUID', async () => {
    // Hermes on a release APK does not always carry `crypto.randomUUID`, and
    // the guest action used to call it bare: the handler threw before it could
    // navigate, so "Continue Without an Account" did nothing on a device while
    // every test passed (issue 165). This is that platform, simulated.
    const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    try {
      const store = memoryStore();
      const session = await startGuestSession(store);
      expect(session.guestId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(store.value).toContain(session.guestId);
    } finally {
      if (original) Object.defineProperty(globalThis, 'crypto', original);
      else delete (globalThis as { crypto?: unknown }).crypto;
    }
  });
  it('starts a guest session locally and clears it again', async () => {
    const store = memoryStore();
    const session = await startGuestSession(store, new Date('2026-12-14T09:00:00.000Z'));
    expect(session.guestId).toMatch(/[0-9a-f-]{36}/);
    expect(session.startedAt).toBe('2026-12-14T09:00:00.000Z');
    expect(await loadGuestSession(store)).toEqual(session);
    await clearGuestSession(store);
    expect(await loadGuestSession(store)).toBeNull();
  });

  it('ignores a corrupt guest marker instead of pretending there is a guest', async () => {
    const store = memoryStore();
    await store.set('not json');
    expect(await loadGuestSession(store)).toBeNull();
    await store.set(JSON.stringify({ guestId: 'x' }));
    expect(await loadGuestSession(store)).toBeNull();
  });

  it('opens the tabs for a guest and sign-in for nobody', () => {
    expect(entryRoute(false, true)).toBe('/(tabs)/workout');
    expect(entryRoute(true, false)).toBe('/(tabs)/workout');
    expect(entryRoute(false, false)).toBe('/sign-in');
  });

  it('keeps each row\'s own type and sends a repeated row once', () => {
    const entries = buildClaimEntries([
      { type: 'workout', id: '11111111-1111-4111-8111-111111111111', updatedAt: '2026-12-14T09:00:00.000Z' },
      { type: 'exercise', id: '22222222-2222-4222-8222-222222222222', updatedAt: '2026-12-14T09:00:00.000Z' },
      { type: 'workout', id: '11111111-1111-4111-8111-111111111111', updatedAt: '2026-12-14T09:05:00.000Z' },
    ]);
    expect(entries).toEqual([
      { type: 'workout', clientId: '11111111-1111-4111-8111-111111111111', updatedAt: '2026-12-14T09:00:00.000Z' },
      { type: 'exercise', clientId: '22222222-2222-4222-8222-222222222222', updatedAt: '2026-12-14T09:00:00.000Z' },
    ]);
  });

  it('claims only rows with an id and a write time', () => {
    const entries = buildClaimEntries([
      { id: '11111111-1111-4111-8111-111111111111', updatedAt: '2026-12-14T09:00:00.000Z' },
      { id: '', updatedAt: '2026-12-14T09:00:00.000Z' },
      { id: '22222222-2222-4222-8222-222222222222', updatedAt: '' },
    ]);
    expect(entries).toEqual([
      { type: 'exercise', clientId: '11111111-1111-4111-8111-111111111111', updatedAt: '2026-12-14T09:00:00.000Z' },
    ]);
  });
});

describe('where the app opens (issue 171)', () => {
  it('sends a genuinely first run to onboarding', () => {
    expect(entryDestination({ hasSession: false, hasGuest: false, onboardingDue: true })).toBe(
      '/onboarding/train',
    );
  });

  it('does not send a returning guest back through onboarding', () => {
    // The defect: a guest who entered from the sign-in screen never completed
    // onboarding, so every cold start put them back in front of it with their
    // data behind it.
    expect(entryDestination({ hasSession: false, hasGuest: true, onboardingDue: true })).toBe(
      '/(tabs)/workout',
    );
  });

  it('does not send a signed-in person back through onboarding either', () => {
    expect(entryDestination({ hasSession: true, hasGuest: false, onboardingDue: true })).toBe(
      '/(tabs)/workout',
    );
  });

  it('keeps the onboarding flag for the first run only: it still gates an unidentified open', () => {
    expect(entryDestination({ hasSession: false, hasGuest: false, onboardingDue: false })).toBe(
      '/sign-in',
    );
  });
});
