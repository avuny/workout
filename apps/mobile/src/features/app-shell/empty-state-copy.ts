import { createTranslator, type Translator } from '@avuny/workout-contracts';

/**
 * Copy for a tab that has nothing to show yet (#25), from the string
 * catalogue (#131). Kept free of React Native imports so the unit test can
 * read it without a renderer. Arabic has no entry for these keys yet, so
 * they fall back to English until a translator supplies them.
 */
export type EmptyStateCopy = { title: string; body: string };

export type EmptyStateKey = 'history' | 'workout' | 'measure';

export function emptyStates(
  t: Translator,
): Record<EmptyStateKey, EmptyStateCopy> {
  return {
    history: {
      title: t('empty.history.title'),
      body: t('empty.history.body'),
    },
    workout: {
      title: t('empty.workout.title'),
      body: t('empty.workout.body'),
    },
    measure: {
      title: t('empty.measure.title'),
      body: t('empty.measure.body'),
    },
  };
}

/** English snapshot for tests that assert the copy a route renders. */
export const EMPTY_STATES = emptyStates(createTranslator('en'));
