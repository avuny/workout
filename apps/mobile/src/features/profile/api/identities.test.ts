import { describe, expect, it } from 'vitest';
import { fetchLinkedIdentities, linkProviderIdentity, unlinkProviderIdentity } from './identities';

const payload = {
  identities: [{ provider: 'google', email: 'a@b.co', linkedAt: '2026-12-15T00:00:00.000Z' }],
  hasPassword: true,
  signInMethodCount: 2,
};

describe('mobile linked-identities client (#6)', () => {
  it('GETs /auth/identities with the session token and validates the response', async () => {
    const fetchFn = (async (url: string, init: RequestInit) => {
      expect(url).toBe('http://api.test/auth/identities');
      expect((init.headers as Record<string, string>).authorization).toBe('Bearer token-1');
      return new Response(JSON.stringify(payload), {
        status: 200, headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;
    const result = await fetchLinkedIdentities('token-1', fetchFn, 'http://api.test');
    expect(result).toEqual({ ok: true, data: payload });
  });

  it('posts provider + provider token to /auth/identities/link', async () => {
    const fetchFn = (async (url: string, init: RequestInit) => {
      expect(url).toBe('http://api.test/auth/identities/link');
      expect(JSON.parse(String(init.body))).toEqual({
        provider: 'google', providerToken: 'provider-token',
      });
      return new Response(JSON.stringify(payload), {
        status: 200, headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;
    const result = await linkProviderIdentity(
      'token-1', 'google', 'provider-token', fetchFn, 'http://api.test');
    expect(result.ok).toBe(true);
  });

  it('surfaces the server last-method refusal on unlink', async () => {
    const fetchFn = (async () => new Response(JSON.stringify({
      error: {
        code: 'UNLINK_LAST_METHOD',
        message: 'You cannot unlink your last remaining sign-in method.',
      },
    }), { status: 409, headers: { 'content-type': 'application/json' } })) as typeof fetch;
    const result = await unlinkProviderIdentity('token-1', 'google', fetchFn, 'http://api.test');
    expect(result).toMatchObject({ ok: false, code: 'UNLINK_LAST_METHOD' });
  });

  it('surfaces a network failure as NETWORK', async () => {
    const fetchFn = (async () => { throw new Error('offline'); }) as typeof fetch;
    const result = await fetchLinkedIdentities('token-1', fetchFn, 'http://api.test');
    expect(result).toMatchObject({ ok: false, code: 'NETWORK' });
  });
});
