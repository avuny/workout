import type { Locale } from './locale';

/**
 * Optimistic locale choice with persisted truth (#18 7682396271).
 *
 * The provider renders `current()` immediately on a user choice and
 * persists in the background. Persists are serialised in choice
 * order, so the stored value always ends at the last choice even if
 * writes would otherwise complete out of order. A failed persist
 * reverts only when it is still the latest choice, and reverts to
 * the last confirmed (stored) locale — never to a superseded
 * optimistic value, which would diverge from what is stored. The
 * stored choice read at startup applies only before any user
 * choice, so a slow read cannot override a choice already made.
 */
export interface LocaleChoice {
  current(): Locale;
  applyStored(stored: Locale | null): void;
  choose(next: Locale): Promise<void>;
}

export function createLocaleChoice({
  initial,
  persist,
  onChange,
}: {
  initial: Locale;
  persist: (locale: Locale) => Promise<void>;
  onChange: (locale: Locale) => void;
}): LocaleChoice {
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
