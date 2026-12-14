import { describe, expect, it } from 'vitest';
import {
  buildClaimEntries,
  clearGuestSession,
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
