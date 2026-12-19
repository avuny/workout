import type { ThemeMode } from './theme-mode';

/**
 * Optimistic theme choice with persisted truth, the same shape as the
 * locale choice (i18n/locale-choice.ts) and for the same reason: the
 * control must repaint immediately, the write is a database call that
 * can fail, and a failed write must not leave the screen showing a
 * scheme that is not stored.
 *
 * Persists are serialised in choice order, so the stored value always
 * ends at the last choice even if writes complete out of order. A
 * failed persist reverts only when it is still the latest choice, and
 * reverts to the last confirmed value, never to a superseded
 * optimistic one. The stored choice read at startup applies only
 * before any user choice, so a slow read cannot override one already
 * made.
 */
export interface ThemeChoice {
  current(): ThemeMode;
  applyStored(stored: ThemeMode | null): void;
  choose(next: ThemeMode): Promise<void>;
}

export function createThemeChoice({
  initial,
  persist,
  onChange,
}: {
  initial: ThemeMode;
  persist: (mode: ThemeMode) => Promise<void>;
  onChange: (mode: ThemeMode) => void;
}): ThemeChoice {
  let current = initial;
  let confirmed = initial;
  let userChosen = false;
  let sequence = 0;
  let queue: Promise<void> = Promise.resolve();

  return {
    current: () => current,
    applyStored(stored) {
      if (userChosen || !stored) return;
      confirmed = stored;
      current = stored;
      onChange(stored);
    },
    async choose(next) {
      userChosen = true;
      const token = ++sequence;
      current = next;
      onChange(next);
      const task = queue.then(async () => {
        await persist(next);
        confirmed = next;
      });
      queue = task.catch(() => {});
      try {
        await task;
      } catch (error) {
        if (token === sequence) {
          current = confirmed;
          onChange(confirmed);
        }
        throw error;
      }
    },
  };
}
