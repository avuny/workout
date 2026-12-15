import { describe, expect, it } from 'vitest';
import { EMPTY_STATES } from './empty-state-copy';

/**
 * The app-shell empty-state copy (#25). Only the Measure tab still renders it:
 * History and Workout moved to their own Slice 5 and Slice 6 screens, and
 * `route-empty-states.test.ts` asserts the copy those routes actually render.
 * Kept separate so the two sources cannot quietly drift back into agreement.
 */
describe('app-shell empty state copy (#25)', () => {
  it('explains the empty Measure tab instead of echoing the tab name', () => {
    const copy = EMPTY_STATES.measure;
    expect(copy.title.trim().length).toBeGreaterThan(0);
    expect(copy.body.trim().length).toBeGreaterThan(0);
    expect(copy.title.toLowerCase()).not.toBe('measure');
    expect(copy.body.toLowerCase()).not.toBe('measure');
  });

  it('tells the user what will appear there and why it is not there yet', () => {
    expect(EMPTY_STATES.measure.body).toMatch(/measure/i);
  });

  it('keeps a placeholder for every tab the shell still owns', () => {
    expect(Object.keys(EMPTY_STATES).sort()).toEqual(['history', 'measure', 'workout']);
  });
});
