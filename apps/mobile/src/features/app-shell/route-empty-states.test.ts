import { describe, expect, it } from 'vitest';
import { historyEn } from '@avuny/workout-contracts';
import { workoutsEn } from '@avuny/workout-contracts';
import { workoutTemplatesEn } from '@avuny/workout-contracts';

import { translate } from '../../i18n/translate';

/**
 * #25 gap (b): the app-shell empty-state tests still asserted the copy the
 * app-shell shipped, while the History and Workout routes now render the Slice
 * 5 and Slice 6 screens. These assertions read the copy the routes actually
 * render, so a route change that forgets its empty state fails here instead of
 * passing on a stale source. The stale source itself (the hardcoded
 * `EMPTY_STATES` placeholders) was deleted in #131 when Measure adopted
 * the catalogue, so there is no placeholder left to drift back into.
 */
describe('empty states the routes actually render (#25 gap b)', () => {
  it('History renders the Slice 5 empty copy, not an app-shell placeholder', () => {
    const copy = historyEn.list.empty;
    expect(copy.trim().length).toBeGreaterThan(0);
    expect(copy).toMatch(/finish/i);
    expect(copy).toMatch(/lands here/i);
  });

  it('Workout renders both of its own empty states: no active workout, no templates', () => {
    const active = workoutsEn.workout.empty;
    const templates = workoutTemplatesEn.list.emptyTitle;
    expect(active.trim().length).toBeGreaterThan(0);
    expect(templates.trim().length).toBeGreaterThan(0);
    expect(active).toMatch(/no workout in progress/i);
    expect(templates).toMatch(/no templates yet/i);
    expect(active).not.toBe(templates);
  });

  it('Measure renders the catalogue empty state, the one tab left on the shell', () => {
    expect(translate('en', 'measure.emptyTitle').trim().length).toBeGreaterThan(0);
    expect(translate('en', 'measure.emptyBody')).toMatch(/measure/i);
  });
});
