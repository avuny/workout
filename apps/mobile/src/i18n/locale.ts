/**
 * App-wide locale (sync issue #18, avuny confirmation 7682396271).
 *
 * One shared source for every feature: a stored device-level choice
 * wins, otherwise the device locale decides (`ar*` -> `ar`, anything
 * else -> `en`). Invalid stored values fall back the same way. The
 * choice is device-level and never synced, so guest, signed-in and
 * signed-out states all keep it. No i18n dependency: the string catalogue
 * lives in contracts (#131) and containers bind it to this locale through
 * `useTranslation`, while module copy that already shipped en/ar pairs
 * keeps taking `locale` as a prop.
 */
export type Locale = 'en' | 'ar';

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'ar';
}

/** Pure resolution: stored choice, else device locale, else `en`. */
export function resolveLocale(
  stored: string | null | undefined,
  deviceLocale: string | null | undefined,
): Locale {
  if (isLocale(stored)) return stored;
  return deviceLocale?.toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

/** Device locale tag (e.g. `ar-EG`) without a native dependency. */
export function deviceLocaleTag(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale ?? null;
  } catch {
    return null;
  }
}
