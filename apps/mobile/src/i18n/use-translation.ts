import { createTranslator, type Translator } from '@avuny/workout-contracts';

import { useLocale } from './locale-context';

/**
 * The catalogue bound to the app-wide locale (#131).
 *
 * Containers call `const t = useTranslation()` and pass translated copy to
 * pure views, which stay free of i18n. A key with no Arabic entry renders
 * its English string until a translator supplies one; the catalogue and
 * that fallback live in contracts so a future user web reads the same
 * strings instead of re-typing them.
 */
export function useTranslation(): Translator {
  const { locale } = useLocale();
  return createTranslator(locale);
}
