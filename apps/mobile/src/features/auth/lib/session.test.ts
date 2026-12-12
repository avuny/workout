import { describe, expect, it } from 'vitest';
import { applyLocalMigrations, LOCAL_MIGRATIONS } from '../../../db/migrations';
import { fetchCurrentUser, guardRoute, refreshRemoteSession, shouldRefreshSession, isCredentialExpired, isSessionActive, revokeRemoteSession, sessionAfterRevalidation, signInWithEmail } from '../api/sign-in';

describe('mobile sign-in client', () => {
  it('posts identifier/password and parses the session response', async () => {
    const fetchFn = (async (url: string, init: RequestInit) => {
      expect(url).toBe('http://api.test/auth/sign-in');
      expect(JSON.parse(String(init.body))).toEqual({ identifier: 'a@b.co', password: 'password8' });
      return new Response(JSON.stringify({
        user: { id: '00000000-0000-4000-8000-000000000001', email: 'a@b.co', username: 'user_1', emailVerified: false },
        session: { token: 'tok', expiresAt: '2027-01-01T00:00:00.000Z' },
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    const result = await signInWithEmail('A@B.co', 'password8', fetchFn, 'http://api.test');
    expect(result).toMatchObject({ ok: true, data: { session: { token: 'tok' } } });
  });

  it('surfaces the generic invalid-credentials error', async () => {
    const fetchFn = (async () => new Response(JSON.stringify({
      error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
    }), { status: 401, headers: { 'content-type': 'application/json' } })) as typeof fetch;
    const result = await signInWithEmail('a@b.co', 'wrong', fetchFn, 'http://api.test');
    expect(result).toMatchObject({ ok: false, code: 'INVALID_CREDENTIALS' });
  });
});

describe('tabs guard + local migrations', () => {
  it('routes signed-out to sign-in and signed-in to tabs', () => {
    expect(guardRoute(null)).toBe('/sign-in');
    expect(guardRoute({ userId: 'u', email: 'a@b.co', emailVerified: false, expiresAt: '2027-01-01' })).toBe('/(tabs)/workout');
    const expired = { userId: 'u', email: 'a@b.co', emailVerified: false, expiresAt: '2020-01-01T00:00:00.000Z' };
    // B1: expired server credential never blocks offline local data.
    expect(isSessionActive(expired, new Date('2026-12-11T00:00:00.000Z'))).toBe(false);
    expect(isCredentialExpired(expired, new Date('2026-12-11T00:00:00.000Z'))).toBe(true);
    expect(guardRoute(expired)).toBe('/(tabs)/workout');
  });

  it('migration v1 creates users/sessions with sync columns and is idempotent', async () => {
    const executed: string[] = [];
    let version: number | null = null;
    const db = {
      async execAsync(sql: string) {
        executed.push(sql);
        const m = sql.match(/INSERT INTO _migrations \(version\) VALUES \((\d+)\)/);
        if (m) version = Number(m[1]);
      },
      async getFirstAsync<T>() { return { version } as T; },
    };
    const latest = Math.max(...LOCAL_MIGRATIONS.map((m) => m.version));
    expect(await applyLocalMigrations(db)).toBe(latest);
    const ddl = executed.join('\n');
    expect(ddl).toContain('CREATE TABLE IF NOT EXISTS users');
    expect(ddl).toContain('CREATE TABLE IF NOT EXISTS sessions');
    expect(ddl).toContain('updated_at');
    expect(ddl).toContain('deleted_at');
    const count = executed.length;
    expect(await applyLocalMigrations(db)).toBe(latest);
    // Second run applies no migration DDL again (upgrade preserves data).
    expect(executed.slice(count).join('\n')).not.toContain('CREATE TABLE IF NOT EXISTS users');
    expect(LOCAL_MIGRATIONS.length).toBeGreaterThanOrEqual(3);
    expect(LOCAL_MIGRATIONS.map((m) => m.version)).toEqual([...LOCAL_MIGRATIONS.map((m) => m.version)].sort((a, b) => a - b));
    expect(new Set(LOCAL_MIGRATIONS.map((m) => m.version)).size).toBe(LOCAL_MIGRATIONS.length);
  });
});

describe('mobile current-user client', () => {
  it('sends the session token to /auth/me', async () => {
    const fetchFn = (async (url: string, init: RequestInit) => {
      expect(url).toBe('http://api.test/auth/me');
      expect((init.headers as Record<string, string>).authorization).toBe('Bearer tok');
      return new Response(JSON.stringify({
        user: { id: '00000000-0000-4000-8000-000000000001', email: 'a@b.co', username: 'user_1', emailVerified: false },
        session: { expiresAt: '2027-01-01T00:00:00.000Z' },
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    expect(await fetchCurrentUser('tok', fetchFn, 'http://api.test')).toMatchObject({
      ok: true,
      data: { user: { email: 'a@b.co' } },
    });
  });
});

describe('session revalidation decision', () => {
  const local = { userId: 'u', email: 'a@b.co', emailVerified: false, expiresAt: '2027-01-01T00:00:00.000Z' };
  it('clears local access when the server says UNAUTHORIZED (revoked)', () => {
    expect(sessionAfterRevalidation(local, { ok: false, code: 'UNAUTHORIZED', message: 'x' }))
      .toEqual({ session: null, cleared: true });
  });
  it('keeps local access when credential expired, even if server says UNAUTHORIZED', () => {
    const expired = { ...local, expiresAt: '2020-01-01T00:00:00.000Z' };
    expect(sessionAfterRevalidation(expired,
      { ok: false, code: 'UNAUTHORIZED', message: 'x' }, new Date('2026-12-11T00:00:00.000Z')))
      .toEqual({ session: expired, cleared: false });
  });
  it('keeps local access offline (NETWORK) and on success', () => {
    expect(sessionAfterRevalidation(local, { ok: false, code: 'NETWORK', message: 'x' }))
      .toEqual({ session: local, cleared: false });
    expect(sessionAfterRevalidation(null, { ok: false, code: 'UNAUTHORIZED', message: 'x' }))
      .toEqual({ session: null, cleared: false });
  });
});

describe('remote sign-out confirmation', () => {
  it('HTTP failure is not success; OK confirms revocation', async () => {
    const fail = (async () => new Response('err', { status: 500 })) as typeof fetch;
    const okFetch = (async () => new Response('{}', { status: 200 })) as typeof fetch;
    const offline = (async () => { throw new Error('offline'); }) as typeof fetch;
    expect(await revokeRemoteSession('tok', fail, 'http://api.test')).toBe(false);
    expect(await revokeRemoteSession('tok', offline, 'http://api.test')).toBe(false);
    expect(await revokeRemoteSession('tok', okFetch, 'http://api.test')).toBe(true);
  });
});

describe('silent token refresh', () => {
  const now = new Date('2026-12-11T00:00:00.000Z');
  const base = { userId: 'u', email: 'a@b.co', emailVerified: false };
  it('refreshes only inside the last 7 days, never after expiry', () => {
    expect(shouldRefreshSession({ ...base, expiresAt: '2026-12-17T00:00:00.000Z' }, now)).toBe(true);
    expect(shouldRefreshSession({ ...base, expiresAt: '2027-01-10T00:00:00.000Z' }, now)).toBe(false);
    expect(shouldRefreshSession({ ...base, expiresAt: '2026-12-10T00:00:00.000Z' }, now)).toBe(false);
    expect(shouldRefreshSession(null, now)).toBe(false);
  });
  it('posts to /auth/refresh with bearer token and parses rotated session', async () => {
    const fetchFn = (async (url: string, init: RequestInit) => {
      expect(url).toBe('http://api.test/auth/refresh');
      expect((init.headers as Record<string, string>).authorization).toBe('Bearer ' + 'tok');
      return new Response(JSON.stringify({
        user: { id: '00000000-0000-4000-8000-000000000001', email: 'a@b.co', username: 'user_1', emailVerified: false },
        session: { token: 'tok2', expiresAt: '2027-01-10T00:00:00.000Z' },
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    expect(await refreshRemoteSession('tok', fetchFn, 'http://api.test'))
      .toMatchObject({ ok: true, data: { session: { token: 'tok2' } } });
    const offline = (async () => { throw new Error('offline'); }) as typeof fetch;
    expect(await refreshRemoteSession('tok', offline, 'http://api.test'))
      .toMatchObject({ ok: false, code: 'NETWORK' });
  });
});
