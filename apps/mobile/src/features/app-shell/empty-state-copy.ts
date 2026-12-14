/**
 * Copy for a tab that has nothing to show yet (#25). Kept free of React Native
 * imports so the unit test can read it without a renderer.
 */
export type EmptyStateCopy = { title: string; body: string };

export const EMPTY_STATES: Record<'history' | 'workout' | 'exercises' | 'measure', EmptyStateCopy> = {
  history: {
    title: 'No workouts yet',
    body: 'Finish a workout and it shows up here, newest first.',
  },
  workout: {
    title: 'Nothing in progress',
    body: 'Start from Quick start. Your templates will live here too.',
  },
  exercises: {
    title: 'No exercises yet',
    body: 'The catalog arrives with the Exercises slice; custom exercises come after it.',
  },
  measure: {
    title: 'Nothing measured yet',
    body: 'Body measures land here once the Measure slice is scoped.',
  },
};
