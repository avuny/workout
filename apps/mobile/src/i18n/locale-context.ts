import { createContext, useContext } from 'react';

import type { Locale } from './locale';

export interface LocaleContextValue {
  locale: Locale;
  /** Persists the device-level choice; reverts on persist failure. */
  setLocale: (locale: Locale) => Promise<void>;
}

/**
 * The locale context on its own, free of the DB-backed provider, so a
 * component reading the locale (or the catalogue bound to it) does not
 * pull expo-sqlite into every suite that renders it.
 */
export const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en',
  setLocale: async () => {},
});

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}
