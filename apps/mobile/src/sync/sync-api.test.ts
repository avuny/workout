import { describe, expect, it, vi } from 'vitest';
import { createSyncTransport, SyncTransportError } from './sync-api';

/**
 * Production transport adapter (#16 transport swap) exercised
 * through the real Orval generated client + mutator against a
 * fake fetch: push/pull round-trip, session token on the wire,
 * 401 refresh-retry, non-200 throws, malformed 200 rejected by
 * contract validation before the engine can see it.
 */

const change = {
  table: 'workouts' as const,
  recordId: '11111111-1111-4111-8111-111111111111',
  operation: 'upsert' as const,
  payload: {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Leg day',
    updated_at: '2026-12-16T09:00:00.000Z',
    deleted_at: null,
  },
  idempotencyKey: 'a1b2c3d4-e5f6-0718-293a-4b5c6d7e8f90',
  clientUpdatedAt: '2026-12-16T09:00:00.000Z',
};

const pushOk = {
  acceptedKeys: [change.idempotencyKey],
  rejected: [],
  serverTime: '2026-12-16T09:01:00.000Z',
  cursor: 'cursor-1',
};

const pullOk = {
  changes: [{ ...change, serverUpdatedAt: '2026-12-16T09:01:00.000Z' }],
  serverTime: '2026-12-16T09:02:00.000Z',
  nextCursor: 'cursor-2',
};

function res(status: number, body: unknown = {}) {
  return { status, headers: new Headers(), json: async () => body } as Response;
}

interface Seen {
  url: string;
  method?: string;
  authorization: string | null;
  body: unknown;
}

function fakeFetch(handler: (seen: Seen, call: number) => Response) {
  const seen: Seen[] = [];
  const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
    const entry: Seen = {
      url,
      method: init?.method,
      authorization: new Headers(init?.headers).get('authorization'),
      body: init?.body ? JSON.parse(String(init.body)) : null,
    };
    seen.push(entry);
    return handler(entry, seen.length);
  }) as unknown as typeof fetch;
  return { fetchFn, seen };
}

describe('createSyncTransport (#16 generated-client adapter)', () => {
  it('push round-trips through the generated client with the session token', async () => {
    const { fetchFn, seen } = fakeFetch(() => res(200, pushOk));
    const transport = createSyncTransport({
      getToken: async () => 'session-token',
      fetchFn,
      baseUrl: 'http://api.test',
    });
    await expect(transport.push({ changes: [change] })).resolves.toEqual(
      pushOk,
    );
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe('http://api.test/sync/push');
    expect(seen[0].method).toBe('POST');
    expect(seen[0].authorization).toBe('Bearer session-token');
    expect(seen[0].body).toEqual({ changes: [change] });
  });

  it('pull round-trips the cursor and returns validated changes', async () => {
    const { fetchFn, seen } = fakeFetch(() => res(200, pullOk));
    const transport = createSyncTransport({
      getToken: async () => 'session-token',
      fetchFn,
      baseUrl: 'http://api.test',
    });
    await expect(transport.pull({ cursor: 'cursor-1' })).resolves.toEqual(
      pullOk,
    );
    expect(seen[0].url).toBe('http://api.test/sync/pull');
    expect(seen[0].body).toEqual({ cursor: 'cursor-1' });
  });

  it('reads the token fresh per call (it rotates)', async () => {
    const { fetchFn, seen } = fakeFetch((entry) =>
      entry.url.endsWith('/sync/push') ? res(200, pushOk) : res(200, pullOk),
    );
    let token = 'first-token';
    const transport = createSyncTransport({
      getToken: async () => token,
      fetchFn,
      baseUrl: 'http://api.test',
    });
    await transport.push({ changes: [change] });
    token = 'rotated-token';
    await transport.pull({ cursor: null });
    expect(seen.map((s) => s.authorization)).toEqual([
      'Bearer first-token',
      'Bearer rotated-token',
    ]);
  });

  it('401 refreshes via onUnauthorized and retries once with the fresh token', async () => {
    const { fetchFn, seen } = fakeFetch((_entry, call) =>
      call === 1
        ? res(401, { error: { code: 'UNAUTHORIZED', message: 'expired' } })
        : res(200, pushOk),
    );
    const refreshToken = vi.fn(async (stale: string) =>
      stale === 'stale-token' ? 'fresh-token' : null,
    );
    const transport = createSyncTransport({
      getToken: async () => 'stale-token',
      refreshToken,
      fetchFn,
      baseUrl: 'http://api.test',
    });
    await expect(transport.push({ changes: [change] })).resolves.toEqual(
      pushOk,
    );
    expect(refreshToken).toHaveBeenCalledTimes(1);
    expect(refreshToken).toHaveBeenCalledWith('stale-token');
    expect(seen.map((s) => s.authorization)).toEqual([
      'Bearer stale-token',
      'Bearer fresh-token',
    ]);
    // Same body (same idempotency keys) on the retry.
    expect(seen[1].body).toEqual(seen[0].body);
  });

  it('401 with failed refresh throws so engine backoff applies, no retry loop', async () => {
    const { fetchFn, seen } = fakeFetch(() =>
      res(401, { error: { code: 'UNAUTHORIZED', message: 'revoked' } }),
    );
    const transport = createSyncTransport({
      getToken: async () => 'stale-token',
      refreshToken: async () => null,
      fetchFn,
      baseUrl: 'http://api.test',
    });
    await expect(transport.pull({ cursor: null })).rejects.toMatchObject({
      name: 'SyncTransportError',
      status: 401,
    });
    await expect(transport.pull({ cursor: null })).rejects.toThrow(
      /401 UNAUTHORIZED/,
    );
    expect(seen).toHaveLength(2); // one attempt per call, never a loop
  });

  it('non-200 throws with status and server code (403 gate, 500)', async () => {
    const forbidden = fakeFetch(() =>
      res(403, { error: { code: 'FEATURE_NOT_ENABLED', message: 'no sync' } }),
    );
    const transport = createSyncTransport({
      getToken: async () => 'session-token',
      fetchFn: forbidden.fetchFn,
      baseUrl: 'http://api.test',
    });
    const error = await transport.push({ changes: [change] }).catch((e) => e);
    expect(error).toBeInstanceOf(SyncTransportError);
    expect(error.status).toBe(403);
    expect(error.message).toMatch(/403 FEATURE_NOT_ENABLED/);

    const broken = fakeFetch(() => res(500, {}));
    const transport500 = createSyncTransport({
      getToken: async () => 'session-token',
      fetchFn: broken.fetchFn,
      baseUrl: 'http://api.test',
    });
    await expect(transport500.pull({ cursor: null })).rejects.toMatchObject({
      status: 500,
    });
  });

  it('malformed 200 is rejected by contract validation, never reaches the engine', async () => {
    const badPush = fakeFetch(() =>
      res(200, {
        acceptedKeys: 'not-an-array',
        serverTime: 'soon',
        cursor: '',
      }),
    );
    const transport = createSyncTransport({
      getToken: async () => 'session-token',
      fetchFn: badPush.fetchFn,
      baseUrl: 'http://api.test',
    });
    await expect(transport.push({ changes: [change] })).rejects.toThrow(
      /did not match the contract/,
    );

    const badPull = fakeFetch(() =>
      res(200, {
        changes: [{ table: 'users' }],
        serverTime: pullOk.serverTime,
        nextCursor: 'c',
      }),
    );
    const transportPull = createSyncTransport({
      getToken: async () => 'session-token',
      fetchFn: badPull.fetchFn,
      baseUrl: 'http://api.test',
    });
    await expect(transportPull.pull({ cursor: null })).rejects.toThrow(
      /did not match the contract/,
    );
  });

  it('no session token throws before any request is sent', async () => {
    const { fetchFn, seen } = fakeFetch(() => res(200, pushOk));
    const transport = createSyncTransport({
      getToken: async () => null,
      fetchFn,
      baseUrl: 'http://api.test',
    });
    await expect(transport.push({ changes: [change] })).rejects.toThrow(
      /no session token/,
    );
    expect(seen).toHaveLength(0);
  });
});
