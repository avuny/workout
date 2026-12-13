import { describe, expect, it, vi } from 'vitest';
import { loadOwnerUserId, resolveOwnerUserId } from './owner-user-id';

describe('owner resolution for wired containers', () => {
  it('uses the signed-in session owner when none is injected', () => {
    expect(resolveOwnerUserId(undefined, 'user-a')).toBe('user-a');
  });

  it('is guest only when there is no session', () => {
    expect(resolveOwnerUserId(undefined, null)).toBeNull();
    expect(resolveOwnerUserId(undefined, undefined)).toBeNull();
  });

  it('an injected owner wins over the session', () => {
    expect(resolveOwnerUserId('user-b', 'user-a')).toBe('user-b');
  });

  it('an explicit injected null stays guest and skips the session read', async () => {
    const loadSession = vi.fn(async () => ({ userId: 'user-a' }));
    await expect(loadOwnerUserId(null, loadSession)).resolves.toBeNull();
    expect(loadSession).not.toHaveBeenCalled();
  });

  it('loads the session owner when none is injected', async () => {
    await expect(
      loadOwnerUserId(undefined, async () => ({ userId: 'user-a' })),
    ).resolves.toBe('user-a');
  });

  it('falls back to guest when the session read fails', async () => {
    await expect(
      loadOwnerUserId(undefined, async () => {
        throw new Error('db unavailable');
      }),
    ).resolves.toBeNull();
  });
});
