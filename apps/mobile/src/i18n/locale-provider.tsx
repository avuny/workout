import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { deviceLocaleTag, resolveLocale, type Locale } from './locale';
import { getLocalLocaleStore } from './local-locale-store';
import type { LocaleStore } from './locale-store';

export interface LocaleContextValue {
  locale: Locale;
  /** Persists the device-level choice; reverts on persist failure. */
  setLocale: (locale: Locale) => Promise<void>;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en',
  setLocale: async () => {},
});

/**
 * Mounted once by the root layout. Starts from the device locale so
 * first paint is never blocked on the DB, then applies the stored
 * choice once read. A failed read keeps the device locale; a failed
 * write reverts (same rule as the weight-unit toggle). RTL
 * forcing/reload is a separate shared decision (#18 7682396271).
 */
export function LocaleProvider({
  store: injectedStore,
  deviceLocale: injectedDeviceLocale,
  children,
}: {
  store?: LocaleStore;
  deviceLocale?: string | null;
  children: ReactNode;
}) {
  const deviceTag = injectedDeviceLocale ?? deviceLocaleTag();
  const [locale, setLocaleState] = useState<Locale>(() =>
    resolveLocale(null, deviceTag),
  );
  // A user choice made before the stored read lands wins over it.
  const chosen = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const store = injectedStore ?? (await getLocalLocaleStore());
        const stored = await store.getStoredLocale();
        if (!cancelled && !chosen.current && stored) setLocaleState(stored);
      } catch {
        /* keep device locale */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [injectedStore]);

  const setLocale = useCallback(
    async (next: Locale) => {
      chosen.current = true;
      const previous = locale;
      setLocaleState(next);
      try {
        const store = injectedStore ?? (await getLocalLocaleStore());
        await store.setStoredLocale(next);
      } catch (error) {
        setLocaleState(previous);
        throw error;
      }
    },
    [injectedStore, locale],
  );

  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}
