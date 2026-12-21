import { describe, expect, it } from 'vitest';
import { createThemeChoice } from './theme-choice';
import type { ThemeMode } from './theme-mode';

/**
 * The same guarantees the locale choice has (#246), because it is the
 * same problem: the control must repaint now, the write is a database
 * call that can fail, and a failed write must not leave the screen
 * showing a scheme that is not stored.
 */
describe('theme choice', () => {
  it('applies the stored value only before a user choice', () => {
    const seen: ThemeMode[] = [];
    const choice = createThemeChoice({
      initial: 'system',
      persist: async () => undefined,
      onChange: (mode) => seen.push(mode),
    });
    choice.applyStored('dark');
    expect(choice.current()).toBe('dark');
    void choice.choose('light');
    // A slow startup read must not override a choice already made.
    choice.applyStored('dark');
    expect(choice.current()).toBe('light');
    expect(seen).toEqual(['dark', 'light']);
  });

  it('reverts to the last confirmed value when the write fails', async () => {
    const seen: ThemeMode[] = [];
    const choice = createThemeChoice({
      initial: 'system',
      persist: async () => {
        throw new Error('disk full');
      },
      onChange: (mode) => seen.push(mode),
    });
    await expect(choice.choose('dark')).rejects.toThrow('disk full');
    expect(choice.current()).toBe('system');
    expect(seen).toEqual(['dark', 'system']);
  });

  it('serialises persists so the stored value ends at the last choice', async () => {
    const order: ThemeMode[] = [];
    let releaseFirst: () => void = () => undefined;
    const firstDone = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const choice = createThemeChoice({
      initial: 'system',
      persist: async (mode) => {
        if (mode === 'dark') await firstDone;
        order.push(mode);
      },
      onChange: () => undefined,
    });
    const first = choice.choose('dark');
    const second = choice.choose('light');
    releaseFirst();
    await Promise.all([first, second]);
    expect(order).toEqual(['dark', 'light']);
    expect(choice.current()).toBe('light');
  });
});
