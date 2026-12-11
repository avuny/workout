import { describe, expect, it, vi } from 'vitest';
import { customInstance } from './mutator';

function res(status: number, body: unknown = {}) {
  return { status, headers: new Headers(), json: async () => body } as Response;
}

describe('customInstance refresh-on-401 (avuny-books mutator pattern)', () => {
  it('refreshes once and retries the original request with the new token', async () => {
    const seen: (string | null)[] = [];
    const fetchFn = vi.fn(async (_url: string, init?: RequestInit) => {
      seen.push(new Headers(init?.headers).get('authorization'));
      return seen.length === 1 ? res(401) : res(200, { ok: true });
    }) as unknown as typeof fetch;
    const onUnauthorized = vi.fn(async () => 'fresh-token');
    const out = await customInstance<{ status: number }>('/auth/me', {
      fetchFn, baseUrl: 'http://x', token: 'stale', onUnauthorized,
    });
    expect(out.status).toBe(200);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(['Bearer stale', 'Bearer fresh-token']);
  });

  it('single-flight: concurrent 401s share one refresh, all retry', async () => {
    let calls = 0;
    const fetchFn = vi.fn(async (_url: string, init?: RequestInit) => {
      calls += 1;
      const auth = new Headers(init?.headers).get('authorization');
      return auth === 'Bearer fresh' ? res(200) : res(401);
    }) as unknown as typeof fetch;
    const onUnauthorized = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 10));
      return 'fresh';
    });
    const opts = { fetchFn, baseUrl: 'http://x', token: 'stale', onUnauthorized };
    const [a, b] = await Promise.all([
      customInstance<{ status: number }>('/a', opts),
      customInstance<{ status: number }>('/b', opts),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(calls).toBe(4);
  });

  it('refresh failure returns the original 401, no retry loop, no throw', async () => {
    const fetchFn = vi.fn(async () => res(401, { error: { code: 'UNAUTHORIZED' } })) as unknown as typeof fetch;
    const out = await customInstance<{ status: number }>('/auth/me', {
      fetchFn, baseUrl: 'http://x', token: 'stale', onUnauthorized: async () => null,
    });
    expect(out.status).toBe(401);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('never refreshes unauthenticated or non-401 requests', async () => {
    const onUnauthorized = vi.fn(async () => 'fresh');
    const fetch401 = vi.fn(async () => res(401)) as unknown as typeof fetch;
    await customInstance('/auth/sign-in', { fetchFn: fetch401, baseUrl: 'http://x', onUnauthorized });
    const fetch500 = vi.fn(async () => res(500)) as unknown as typeof fetch;
    await customInstance('/auth/me', { fetchFn: fetch500, baseUrl: 'http://x', token: 't', onUnauthorized });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
