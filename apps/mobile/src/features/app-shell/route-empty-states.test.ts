import { describe, expect, it } from 'vitest';
import { EMPTY_STATES } from './empty-state-copy';
import { historyEn } from '@avuny/workout-contracts';
import { workoutsEn } from '@avuny/workout-contracts';
import { workoutTemplatesEn } from '../workout-templates/locales/en';

/**
 * #25 gap (b): the app-shell empty-state tests still asserted the copy the
 * app-shell shipped, while the History and Workout routes now render the Slice
 * 5 and Slice 6 screens. These assertions read the copy the routes actually
 * render, so a route change that forgets its empty state fails here instead of
 * passing on a stale source.
 */
describe('empty states the routes actually render (#25 gap b)', () => {
  it('History renders the Slice 5 empty copy, not the app-shell placeholder', () => {
    const copy = historyEn.list.empty;
    expect(copy.trim().length).toBeGreaterThan(0);
    expect(copy).toMatch(/finish/i);
    expect(copy).toMatch(/lands here/i);
    // The app-shell placeholder is no longer what the tab shows; keep them from
    // drifting back into agreement by accident.
    expect(copy).not.toBe(EMPTY_STATES.history.body);
  });

  it('Workout renders both of its own empty states: no active workout, no templates', () => {
    const active = workoutsEn.workout.empty;
    const templates = workoutTemplatesEn.list.emptyTitle;
    expect(active.trim().length).toBeGreaterThan(0);
    expect(templates.trim().length).toBeGreaterThan(0);
    expect(active).toMatch(/no workout in progress/i);
    expect(templates).toMatch(/no templates yet/i);
    expect(active).not.toBe(templates);
    expect(active).not.toBe(EMPTY_STATES.workout.body);
  });

  it('Measure still renders the app-shell empty state, which is the one tab left on it', () => {
    expect(EMPTY_STATES.measure.title.trim().length).toBeGreaterThan(0);
    expect(EMPTY_STATES.measure.body).toMatch(/measure/i);
  });
});
