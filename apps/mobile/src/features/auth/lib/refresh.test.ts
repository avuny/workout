import { describe, expect, it, vi } from 'vitest';
import { singleFlightByToken, tokenAfterCasLoss } from './refresh';

describe('shared token-keyed refresh single-flight (Codex blocker 1)', () => {
  it('two concurrent revalidations with one token rotate exactly once; neither clears', async () => {
    // Simulates RootLayout + Index + tabs layout firing revalidation on
    // one launch inside the refresh window against the server CAS:
    // only the first refresh may reach the server.
    let serverRefreshes = 0;
    let storedToken = 'tok-old';
    const refreshAndPersist = vi.fn(async (token: string) => {
      serverRefreshes += 1;
      await new Promise((r) => setTimeout(r, 10));
      if (token !== 'tok-old') return { ok: false as const, code: 'UNAUTHORIZED' };
      storedToken = 'tok-new';
      return { ok: true as const, token: storedToken };
    });
    const revalidate = () => singleFlightByToken('tok-old', () => refreshAndPersist('tok-old'));
    const [a, b, c] = await Promise.all([revalidate(), revalidate(), revalidate()]);
    expect(serverRefreshes).toBe(1);
    expect([a, b, c]).toEqual([
      { ok: true, token: 'tok-new' },
      { ok: true, token: 'tok-new' },
      { ok: true, token: 'tok-new' },
    ]);
    expect(storedToken).toBe('tok-new');
  });

  it('different tokens refresh independently', async () => {
    const run = vi.fn(async (t: string) => t);
    const [a, b] = await Promise.all([
      singleFlightByToken('tok-1', () => run('tok-1')),
      singleFlightByToken('tok-2', () => run('tok-2')),
    ]);
    expect([a, b]).toEqual(['tok-1', 'tok-2']);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('late 401 after the winning refresh settled: changed stored token means alive, not revoked', async () => {
    // Winner rotated and persisted; a late caller still holding the old
    // token gets its 401 after the shared promise settled. Re-reading
    // storage must surface the replacement instead of clearing.
    let storedToken: string | null = 'tok-old';
    await singleFlightByToken('tok-old', async () => {
      storedToken = 'tok-new';
      return storedToken;
    });
    expect(await tokenAfterCasLoss('tok-old', async () => storedToken)).toBe('tok-new');
    // Genuinely revoked: stored token unchanged or absent.
    expect(await tokenAfterCasLoss('tok-new', async () => 'tok-new')).toBeNull();
    expect(await tokenAfterCasLoss('tok-new', async () => null)).toBeNull();
  });

  it('a settled entry does not block a later refresh of a newer token', async () => {
    const run = vi.fn(async () => 'done');
    await singleFlightByToken('tok-a', run);
    await singleFlightByToken('tok-a', run);
    expect(run).toHaveBeenCalledTimes(2);
  });
});
