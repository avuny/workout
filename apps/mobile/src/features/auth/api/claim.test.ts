import { describe, expect, it } from 'vitest';
import { claimGuestData } from './claim';

const ENTRY = { type: 'exercise' as const, clientId: '11111111-1111-4111-8111-111111111111', updatedAt: '2026-12-14T09:00:00.000Z' };

describe('claim client (#7)', () => {
  it('posts the rows with the session token and returns the server result', async () => {
    let seen: { url: string; body: unknown; auth: string | null } | null = null;
    const fetchFn = (async (url: string, init: RequestInit) => {
      seen = { url, body: JSON.parse(String(init.body)), auth: new Headers(init.headers).get('authorization') };
      return new Response(JSON.stringify({ results: [{ ...ENTRY, status: 'claimed' }] }), { status: 200 });
    }) as unknown as typeof fetch;
    const result = await claimGuestData([ENTRY], 'tok', fetchFn, 'http://api');
    expect(result.ok).toBe(true);
    expect(seen!.url).toBe('http://api/auth/guest/claim');
    expect(seen!.auth).toBe('Bearer tok');
    expect(seen!.body).toEqual({ entities: [ENTRY] });
  });

  it('reports a conflict and a network failure as failures, not throws', async () => {
    const conflict = (async () => new Response('{}', { status: 409 })) as unknown as typeof fetch;
    expect(await claimGuestData([ENTRY], 'tok', conflict, 'http://api')).toEqual({ ok: false, code: 'CONFLICT' });

    const offline = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect(await claimGuestData([ENTRY], 'tok', offline, 'http://api')).toEqual({ ok: false, code: 'NETWORK' });
  });

  it('does not call the server when the guest has no rows', async () => {
    let called = false;
    const fetchFn = (async () => { called = true; return new Response('{}'); }) as unknown as typeof fetch;
    expect(await claimGuestData([], 'tok', fetchFn, 'http://api')).toEqual({ ok: true, data: { results: [] } });
    expect(called).toBe(false);
  });
});
