import { describe, expect, it } from 'vitest';
import { isThemeMode, resolveScheme } from './theme-mode';

/**
 * The stored theme choice (#246). Two things matter and both are cheap
 * to get wrong: an unknown stored value must not pin someone's app to a
 * scheme, and "system" must reproduce exactly the behaviour the app had
 * before the choice existed.
 */
describe('theme mode', () => {
  it('accepts only the three known values', () => {
    expect(isThemeMode('system')).toBe(true);
    expect(isThemeMode('light')).toBe(true);
    expect(isThemeMode('dark')).toBe(true);
    expect(isThemeMode('DARK')).toBe(false);
    expect(isThemeMode('')).toBe(false);
    expect(isThemeMode(null)).toBe(false);
    expect(isThemeMode(undefined)).toBe(false);
  });

  it('follows the device in system mode, and the choice otherwise', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
    // React Native reports null before the platform answers; the app
    // defaulted to light there before this choice existed and still does.
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('system', undefined)).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
    expect(resolveScheme('light', 'dark')).toBe('light');
  });
});
