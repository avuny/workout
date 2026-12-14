import { describe, expect, it, vi } from 'vitest';
import { loadOwnerUserId } from './owner';

describe('owner resolution for the Exercises container', () => {
  it('an explicit injected null stays guest and skips the session read', async () => {
    const loadSession = vi.fn(async () => ({ userId: 'user-a' }));
    await expect(loadOwnerUserId(null, loadSession)).resolves.toBeNull();
    expect(loadSession).not.toHaveBeenCalled();
  });

  it('an injected owner wins over the session', async () => {
    const loadSession = vi.fn(async () => ({ userId: 'user-a' }));
    await expect(loadOwnerUserId('user-b', loadSession)).resolves.toBe(
      'user-b',
    );
    expect(loadSession).not.toHaveBeenCalled();
  });

  it('loads the session owner when none is injected', async () => {
    await expect(
      loadOwnerUserId(undefined, async () => ({ userId: 'user-a' })),
    ).resolves.toBe('user-a');
  });

  it('is guest when there is no session or the read fails', async () => {
    await expect(loadOwnerUserId(undefined, async () => null)).resolves.toBeNull();
    await expect(
      loadOwnerUserId(undefined, async () => {
        throw new Error('db unavailable');
      }),
    ).resolves.toBeNull();
  });
});
