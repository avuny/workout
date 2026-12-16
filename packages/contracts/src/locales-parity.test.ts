import { describe, expect, it } from 'vitest';

import { profileSignOutAr } from './auth/locales/ar';
import { profileSignOutEn as authEn } from './auth/locales/en';
import { upgradePromptAr } from './entitlements/locales/ar';
import { upgradePromptEn } from './entitlements/locales/en';
import { linkedProvidersAr } from './profile/locales/ar';
import { linkedProvidersEn } from './profile/locales/en';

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
  ])('%s carries identical keys in en and ar', (_name, en, ar) => {
    expect(keys(ar).sort()).toEqual(keys(en).sort());
  });
});
