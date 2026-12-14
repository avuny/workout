import { describe, expect, it } from 'vitest';
import type { GuestClaimEntry } from '@avuny/workout-contracts';
import { claimGuestData, claimGuestDataInBatches, claimPendingGuestData } from './claim';
import { startGuestSession, type GuestStore } from '../lib/guest';

const ENTRY = { type: 'exercise' as const, clientId: '11111111-1111-4111-8111-111111111111', updatedAt: '2026-12-14T09:00:00.000Z' };

function memoryStore(): GuestStore & { value: string | null } {
  const store = {
    value: null as string | null,
    async get() { return store.value; },
    async set(v: string) { store.value = v; },
    async clear() { store.value = null; },
  };
  return store;
}

const okBody = (status = 'claimed') => JSON.stringify({ results: [{ ...ENTRY, status }] });

describe('claim client (#7)', () => {
  it('posts the rows with the session token and returns the server result', async () => {
    let seen: { url: string; body: unknown; auth: string | null } | null = null;
    const fetchFn = (async (url: string, init: RequestInit) => {
      seen = { url, body: JSON.parse(String(init.body)), auth: new Headers(init.headers).get('authorization') };
      return new Response(okBody(), { status: 200 });
    }) as unknown as typeof fetch;
    const result = await claimGuestData([ENTRY], 'tok', fetchFn, 'http://api');
    expect(result.ok).toBe(true);
    expect(seen!.url).toBe('http://api/auth/guest/claim');
    expect(seen!.auth).toBe('Bearer tok');
    expect(seen!.body).toEqual({ entities: [ENTRY] });
  });

  it('reports a server failure and a network failure as failures, not throws', async () => {
    const failing = (async () => new Response('{}', { status: 500 })) as unknown as typeof fetch;
    expect(await claimGuestData([ENTRY], 'tok', failing, 'http://api')).toEqual({ ok: false, code: 'FAILED' });

    const offline = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect(await claimGuestData([ENTRY], 'tok', offline, 'http://api')).toEqual({ ok: false, code: 'NETWORK' });
  });

  it('does not trust a 200 whose body is not the contract shape', async () => {
    const nonsense = (async () => new Response(JSON.stringify({ saved: true }), { status: 200 })) as unknown as typeof fetch;
    expect(await claimGuestData([ENTRY], 'tok', nonsense, 'http://api')).toEqual({ ok: false, code: 'UNEXPECTED' });
  });

  it('does not call the server when the guest has no rows', async () => {
    let called = false;
    const fetchFn = (async () => { called = true; return new Response('{}'); }) as unknown as typeof fetch;
    expect(await claimGuestData([], 'tok', fetchFn, 'http://api')).toEqual({ ok: true, data: { results: [] } });
    expect(called).toBe(false);
  });

  it('sends more than 500 rows in contract-sized batches and merges the results', async () => {
    const entries: GuestClaimEntry[] = Array.from({ length: 501 }, (_, index) => ({
      type: 'exercise' as const,
      clientId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
      updatedAt: '2026-12-14T09:00:00.000Z',
    }));
    const sizes: number[] = [];
    const fetchFn = (async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as { entities: GuestClaimEntry[] };
      sizes.push(body.entities.length);
      return new Response(JSON.stringify({ results: body.entities.map((e) => ({ type: e.type, clientId: e.clientId, status: 'claimed' })) }), { status: 200 });
    }) as unknown as typeof fetch;

    const result = await claimGuestDataInBatches(entries, 'tok', fetchFn, 'http://api');
    expect(sizes).toEqual([500, 1]);
    expect(result.ok && result.data.results).toHaveLength(501);
  });
});

describe('claim after sign-up (#7)', () => {
  it('keeps the guest marker when the local read fails instead of claiming nothing', async () => {
    const store = memoryStore();
    await startGuestSession(store);
    const result = await claimPendingGuestData({
      token: 'tok',
      userId: 'user-a',
      loadRows: async () => { throw new Error('db locked'); },
      store,
    });
    expect(result).toEqual({ ok: false, code: 'LOCAL_READ' });
    expect(store.value).not.toBeNull();
  });

  it('re-owns the claimed rows for the new account and clears the marker', async () => {
    const store = memoryStore();
    await startGuestSession(store);
    const owned: Array<{ userId: string; rows: ReadonlyArray<{ type: string; clientId: string }> }> = [];
    const fetchFn = (async () => new Response(okBody(), { status: 200 })) as unknown as typeof fetch;

    const result = await claimPendingGuestData({
      token: 'tok',
      userId: 'user-a',
      loadRows: async () => [{ id: ENTRY.clientId, updatedAt: ENTRY.updatedAt }],
      ownRows: async (userId, rows) => { owned.push({ userId, rows }); },
      store,
      fetchFn,
      baseUrl: 'http://api',
    });

    expect(result.ok).toBe(true);
    expect(owned).toEqual([{ userId: 'user-a', rows: [{ type: 'exercise', clientId: ENTRY.clientId }] }]);
    expect(store.value).toBeNull();
  });

  it('claims the rest of the batch but never re-owns a row another account holds', async () => {
    const store = memoryStore();
    await startGuestSession(store);
    const other = { type: 'exercise' as const, clientId: '22222222-2222-4222-8222-222222222222', updatedAt: '2026-12-14T09:00:00.000Z' };
    const owned: Array<ReadonlyArray<{ type: string; clientId: string }>> = [];
    const fetchFn = (async () => new Response(JSON.stringify({
      results: [
        { ...ENTRY, status: 'claimed' },
        { ...other, status: 'conflict' },
      ],
    }), { status: 200 })) as unknown as typeof fetch;

    const result = await claimPendingGuestData({
      token: 'tok',
      userId: 'user-a',
      loadRows: async () => [
        { id: ENTRY.clientId, updatedAt: ENTRY.updatedAt },
        { id: other.clientId, updatedAt: other.updatedAt },
      ],
      ownRows: async (_userId, rows) => { owned.push(rows); },
      store,
      fetchFn,
      baseUrl: 'http://api',
    });

    expect(result.ok).toBe(true);
    expect(owned).toEqual([[{ type: 'exercise', clientId: ENTRY.clientId }]]);
    expect(store.value).toBeNull();
  });

  it('keeps the marker when the claim call fails, so the next foreground retries', async () => {
    const store = memoryStore();
    await startGuestSession(store);
    const offline = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    const result = await claimPendingGuestData({
      token: 'tok',
      userId: 'user-a',
      loadRows: async () => [{ id: ENTRY.clientId, updatedAt: ENTRY.updatedAt }],
      ownRows: async () => undefined,
      store,
      fetchFn: offline,
      baseUrl: 'http://api',
    });
    expect(result).toEqual({ ok: false, code: 'NETWORK' });
    expect(store.value).not.toBeNull();
  });

  it('keeps the marker when the rows cannot be re-owned locally, since the retry is idempotent', async () => {
    const store = memoryStore();
    await startGuestSession(store);
    const fetchFn = (async () => new Response(okBody(), { status: 200 })) as unknown as typeof fetch;
    const result = await claimPendingGuestData({
      token: 'tok',
      userId: 'user-a',
      loadRows: async () => [{ id: ENTRY.clientId, updatedAt: ENTRY.updatedAt }],
      ownRows: async () => { throw new Error('write failed'); },
      store,
      fetchFn,
      baseUrl: 'http://api',
    });
    expect(result).toEqual({ ok: false, code: 'LOCAL_WRITE' });
    expect(store.value).not.toBeNull();
  });

  it('does nothing when there is no guest marker', async () => {
    const store = memoryStore();
    let called = false;
    const result = await claimPendingGuestData({
      token: 'tok',
      userId: 'user-a',
      loadRows: async () => { called = true; return []; },
      store,
    });
    expect(result).toEqual({ ok: true, data: { results: [] } });
    expect(called).toBe(false);
  });
});
