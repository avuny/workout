import { useLocale } from './locale-context';
import { createTranslator, type Translator } from './translate';

/**
 * The catalogue bound to the app-wide locale (#131). Containers call
 * `const t = useTranslation()` and pass translated copy to pure views.
 * A key with no Arabic entry renders English until a translator
 * supplies one; that fallback is named by `fallbackKeys` in tests.
 */
export function useTranslation(): Translator {
  const { locale } = useLocale();
  return createTranslator(locale);
}
