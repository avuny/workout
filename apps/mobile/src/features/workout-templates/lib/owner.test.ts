import { describe, expect, it, vi } from 'vitest';
import { resolveWorkoutTemplateOwner } from './owner';

describe('resolveWorkoutTemplateOwner', () => {
  it('uses the signed-in session owner when none is injected', async () => {
    await expect(
      resolveWorkoutTemplateOwner(undefined, async () => ({
        userId: 'user-1',
      })),
    ).resolves.toBe('user-1');
  });

  it('falls back to guest-local when there is no session', async () => {
    await expect(
      resolveWorkoutTemplateOwner(undefined, async () => null),
    ).resolves.toBeNull();
  });

  it('keeps an explicit guest owner without reading the session', async () => {
    const loadSession = vi.fn(async () => ({ userId: 'user-1' }));
    await expect(resolveWorkoutTemplateOwner(null, loadSession)).resolves.toBe(
      null,
    );
    expect(loadSession).not.toHaveBeenCalled();
  });

  it('keeps an injected owner without reading the session', async () => {
    const loadSession = vi.fn(async () => ({ userId: 'user-2' }));
    await expect(
      resolveWorkoutTemplateOwner('user-1', loadSession),
    ).resolves.toBe('user-1');
    expect(loadSession).not.toHaveBeenCalled();
  });
});
