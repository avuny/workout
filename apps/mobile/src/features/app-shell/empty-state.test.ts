import { describe, expect, it } from 'vitest';

import { fallbackKeys, translate } from '../../i18n/translate';

/**
 * The Measure empty-state copy (#25, adopted into the catalogue in
 * #131). Only the Measure tab still renders the app-shell empty state:
 * History and Workout moved to their own Slice 5 and Slice 6 screens,
 * and `route-empty-states.test.ts` asserts the copy those routes
 * actually render. The hardcoded `EMPTY_STATES` map is gone; this
 * reads the catalogue keys the container renders.
 */
describe('app-shell empty state copy (#25, #131)', () => {
  it('explains the empty Measure tab instead of echoing the tab name', () => {
    const title = translate('en', 'measure.emptyTitle');
    const body = translate('en', 'measure.emptyBody');
    expect(title.trim().length).toBeGreaterThan(0);
    expect(body.trim().length).toBeGreaterThan(0);
    expect(title.toLowerCase()).not.toBe('measure');
    expect(body.toLowerCase()).not.toBe('measure');
  });

  it('tells the user what will appear there and why it is not there yet', () => {
    expect(translate('en', 'measure.emptyBody')).toMatch(/measure/i);
  });

  it('keeps the exact shipped English, with ar falling back visibly', () => {
    expect(translate('en', 'measure.emptyTitle')).toBe('Nothing measured yet');
    expect(translate('en', 'measure.emptyBody')).toBe(
      'Body measures land here once the Measure slice is scoped.',
    );
    // No Arabic copy has been supplied; none is invented here.
    expect(fallbackKeys('ar')).toContain('measure.emptyTitle');
    expect(fallbackKeys('ar')).toContain('measure.emptyBody');
  });
});
