import { describe, expect, it } from 'vitest';
import { createCachedAsync } from './cached-async';

describe('createCachedAsync', () => {
  it('shares one in-flight call and caches the success', async () => {
    let calls = 0;
    const get = createCachedAsync(async () => {
      calls += 1;
      return calls;
    });

    const [a, b] = await Promise.all([get(), get()]);
    expect(a).toBe(1);
    expect(b).toBe(1);
    expect(await get()).toBe(1);
    expect(calls).toBe(1);
  });

  it('does not cache a rejection: the next call retries', async () => {
    let calls = 0;
    const get = createCachedAsync(async () => {
      calls += 1;
      if (calls === 1) throw new Error('open failed');
      return calls;
    });

    await expect(get()).rejects.toThrow('open failed');
    expect(await get()).toBe(2);
    expect(await get()).toBe(2);
    expect(calls).toBe(2);
  });
});
