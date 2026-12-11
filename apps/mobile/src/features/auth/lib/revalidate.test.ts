import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalSession } from '../api/sign-in';
import type { SecureTokenStore } from './session';

/**
 * Integration regression for the launch refresh race (agent-011 / Codex
 * re-review of 920e40fd): these tests drive the real
 * `revalidateLocalSession` entry point — mocked local DB, secure token
 * store and a fetch stub implementing the server compare-and-set — so
 * they fail if the wiring inside revalidation regresses to a direct
 * refresh call that bypasses the shared single-flight. The helper-level
 * tests in refresh.test.ts cannot catch that.
 */

const USER = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'a@b.co',
  username: 'user_1',
  emailVerified: false,
};
const DAY_MS = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString();

/** Stateful fake of the Drizzle chains session.ts actually uses. */
const dbState = vi.hoisted(() => ({
  session: null as LocalSession | null,
}));

vi.mock('../../../db/client', () => ({
  getLocalDb: async () => ({
    select: () => ({
      from: () => ({
        innerJoin: () => ({
          where: () => ({
            orderBy: () => ({
              limit: async () => (dbState.session ? [dbState.session] : []),
            }),
          }),
        }),
      }),
    }),
    insert: () => ({
      values: (values: Record<string, unknown>) => {
        if (typeof values.expiresAt === 'string') {
          dbState.session = {
            userId: String(values.userId),
            email: USER.email,
            username: USER.username,
            emailVerified: USER.emailVerified,
            expiresAt: values.expiresAt,
          };
        }
        return Object.assign(Promise.resolve(), {
          onConflictDoUpdate: async () => undefined,
        });
      },
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          // Retire-on-persist and clear-on-revocation both soft-delete.
          if (values.deletedAt) dbState.session = null;
        },
      }),
    }),
  }),
}));

import { revalidateLocalSession, validateRemoteSession } from './session';

function memoryTokenStore(initial: string | null) {
  let token = initial;
  let pending: string | null = null;
  const store: SecureTokenStore = {
    get: async () => token,
    set: async (next) => { token = next; },
    clear: async () => { token = null; },
    getPendingRevocation: async () => pending,
    setPendingRevocation: async (next) => { pending = next; },
  };
  return { store, current: () => token };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const unauthorized = () =>
  json({ error: { code: 'UNAUTHORIZED', message: 'Session expired.' } }, 401);

/**
 * Fetch stub with server CAS semantics: the first refresh of the live
 * token claims the rotation synchronously (the old token is dead from
 * that instant) but its response is delayed, so a second direct refresh
 * of the old token observes 401 before the winner persists — exactly
 * the launch race. /auth/me accepts only the live token.
 */
function casServer(options: { winnerDelayMs?: number } = {}) {
  let liveToken = 'tok-old';
  let claimed = false;
  const calls = { refresh: 0, me: 0 };
  const fetchFn = (async (url: string, init: RequestInit) => {
    const auth = (init.headers as Record<string, string>).authorization;
    const presented = auth?.replace('Bearer ', '');
    if (url.endsWith('/auth/refresh')) {
      calls.refresh += 1;
      if (presented !== liveToken || claimed) return unauthorized();
      claimed = true;
      liveToken = 'tok-new';
      if (options.winnerDelayMs) {
        await new Promise((resolve) => setTimeout(resolve, options.winnerDelayMs));
      }
      return json({ user: USER, session: { token: 'tok-new', expiresAt: inDays(30) } });
    }
    if (url.endsWith('/auth/me')) {
      calls.me += 1;
      if (presented !== liveToken) return unauthorized();
      return json({ user: USER, session: { expiresAt: inDays(30) } });
    }
    throw new Error(`unexpected url ${url}`);
  }) as typeof fetch;
  return { fetchFn, calls };
}

describe('revalidateLocalSession concurrent refresh (real entry point)', () => {
  beforeEach(() => {
    // Inside the 7-day proactive refresh window, not expired.
    dbState.session = {
      userId: USER.id,
      email: USER.email,
      username: USER.username,
      emailVerified: false,
      expiresAt: inDays(3),
    };
  });

  it('concurrent launch/foreground revalidations rotate once and neither clears', async () => {
    const tokens = memoryTokenStore('tok-old');
    const server = casServer({ winnerDelayMs: 30 });

    const [a, b, c] = await Promise.all([
      revalidateLocalSession(tokens.store, server.fetchFn, 'http://api.test'),
      revalidateLocalSession(tokens.store, server.fetchFn, 'http://api.test'),
      revalidateLocalSession(tokens.store, server.fetchFn, 'http://api.test'),
    ]);

    // One shared flight reached the server; the CAS losers never existed.
    expect(server.calls.refresh).toBe(1);
    for (const result of [a, b, c]) {
      expect(result.cleared).toBe(false);
      expect(result.session?.userId).toBe(USER.id);
    }
    expect(tokens.current()).toBe('tok-new');
    expect(dbState.session?.expiresAt).toBe(a.session?.expiresAt);
  });

  it('proactive revalidation and an on-401 caller share the same flight', async () => {
    const tokens = memoryTokenStore('tok-old');
    const server = casServer({ winnerDelayMs: 30 });

    const [revalidated, validated] = await Promise.all([
      revalidateLocalSession(tokens.store, server.fetchFn, 'http://api.test'),
      // /auth/me with the old token 401s once rotation is claimed; the
      // mutator's onUnauthorized must join the proactive flight.
      validateRemoteSession(tokens.store, server.fetchFn, 'http://api.test'),
    ]);

    expect(server.calls.refresh).toBe(1);
    expect(revalidated.cleared).toBe(false);
    expect(revalidated.session?.userId).toBe(USER.id);
    expect(validated.ok).toBe(true);
    expect(tokens.current()).toBe('tok-new');
  });

  it('late 401 after the winning rotation settled adopts the replacement, never clears', async () => {
    const tokens = memoryTokenStore('tok-old');
    const server = casServer();

    const first = await revalidateLocalSession(tokens.store, server.fetchFn, 'http://api.test');
    expect(first.cleared).toBe(false);
    expect(tokens.current()).toBe('tok-new');

    // A late caller still sees a local session inside the refresh window
    // and presents tok-new, but another rotation has already settled and
    // persisted tok-newer by the time its refresh answers 401.
    dbState.session = { ...dbState.session!, expiresAt: inDays(3) };
    const lateFetch = (async (url: string) => {
      if (url.endsWith('/auth/refresh')) {
        await tokens.store.set('tok-newer');
        dbState.session = { ...dbState.session!, expiresAt: inDays(30) };
        return unauthorized();
      }
      if (url.endsWith('/auth/me')) {
        return json({ user: USER, session: { expiresAt: inDays(30) } });
      }
      throw new Error(`unexpected url ${url}`);
    }) as typeof fetch;

    const late = await revalidateLocalSession(tokens.store, lateFetch, 'http://api.test');
    expect(late.cleared).toBe(false);
    expect(late.session?.userId).toBe(USER.id);
    expect(tokens.current()).toBe('tok-newer');
  });

  it('genuinely revoked token still clears local access', async () => {
    const tokens = memoryTokenStore('tok-revoked');
    const fetchFn = (async () => unauthorized()) as typeof fetch;

    const result = await revalidateLocalSession(tokens.store, fetchFn, 'http://api.test');
    expect(result).toEqual({ session: null, cleared: true });
    expect(tokens.current()).toBeNull();
    expect(dbState.session).toBeNull();
  });
});
