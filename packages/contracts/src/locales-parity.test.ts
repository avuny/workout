import { describe, expect, it } from 'vitest';

import { profileSignOutAr } from './auth/locales/ar';
import { profileSignOutEn as authEn } from './auth/locales/en';
import { upgradePromptAr } from './entitlements/locales/ar';
import { upgradePromptEn } from './entitlements/locales/en';
import { linkedProvidersAr } from './profile/locales/ar';
import { linkedProvidersEn } from './profile/locales/en';
import { historyAr } from './history/locales/ar';
import { historyEn } from './history/locales/en';
import { workoutsAr } from './workout/locales/ar';
import { workoutsEn } from './workout/locales/en';
import { workoutTemplatesAr } from './workout-template/locales/ar';
import { workoutTemplatesEn } from './workout-template/locales/en';

/**
 * Every module's copy ships in two languages, and the pair must carry the same
 * keys. A missing Arabic string is the failure that reaches a device in RTL and
 * nobody notices in review, so it fails here instead.
 */
function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('module copy parity', () => {
  it.each([
    ['auth profile sign-out', authEn, profileSignOutAr],
    ['entitlements upgrade prompt', upgradePromptEn, upgradePromptAr],
    ['profile linked providers', linkedProvidersEn, linkedProvidersAr],
    ['history', historyEn, historyAr],
    ['workouts', workoutsEn, workoutsAr],
    ['workout templates', workoutTemplatesEn, workoutTemplatesAr],
  ])('%s carries identical keys in en and ar', (_name, en, ar) => {
    expect(keys(ar).sort()).toEqual(keys(en).sort());
  });

  it('the Arabic copy is actually Arabic, not a copy of the English', () => {
    // The key-parity check passes when both files are English, which is the
    // failure a translation stub leaves behind.
    expect(historyAr.list.title).not.toBe(historyEn.list.title);
    expect(linkedProvidersAr.title).not.toBe(linkedProvidersEn.title);
    expect(profileSignOutAr.title).not.toBe(authEn.title);
    expect(workoutsAr.workout.title).not.toBe(workoutsEn.workout.title);
    expect(workoutsAr.errors.saveError).not.toBe(workoutsEn.errors.saveError);
    expect(workoutTemplatesAr.list.myTemplates).not.toBe(
      workoutTemplatesEn.list.myTemplates,
    );
  });
});
