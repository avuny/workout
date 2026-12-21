/**
 * The stored theme choice (#246). Three values, not two: "system"
 * follows the device, which is what the app did before there was a
 * choice at all, so a user who never opens the control keeps exactly
 * the behaviour they had.
 *
 * Kept apart from the provider so the parsing and the resolution are
 * pure and testable: an unknown stored value must fall back to
 * "system" rather than to a scheme, because a corrupt row should not
 * pin someone's app to dark forever.
 */
export type ThemeMode = 'system' | 'light' | 'dark';

export const THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark'];

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

/**
 * The scheme a mode resolves to, given the device's scheme. The
 * device value can be null (React Native reports that before the
 * platform answers), which resolves to light, the same default the
 * provider used before this choice existed.
 */
export function resolveScheme(
  mode: ThemeMode,
  system: 'light' | 'dark' | null | undefined,
): 'light' | 'dark' {
  if (mode !== 'system') return mode;
  return system === 'dark' ? 'dark' : 'light';
}
