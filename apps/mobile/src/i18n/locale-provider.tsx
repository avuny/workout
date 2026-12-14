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
import { createLocaleChoice, type LocaleChoice } from './locale-choice';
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
 * write reverts to the last confirmed locale (see locale-choice).
 * RTL forcing/reload is a separate shared decision (#18 7682396271).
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
  const storeRef = useRef(injectedStore);
  storeRef.current = injectedStore;
  const choiceRef = useRef<LocaleChoice | null>(null);
  if (!choiceRef.current) {
    choiceRef.current = createLocaleChoice({
      initial: resolveLocale(null, deviceTag),
      persist: async (next) => {
        const store = storeRef.current ?? (await getLocalLocaleStore());
        await store.setStoredLocale(next);
      },
      onChange: setLocaleState,
    });
  }
  const choice = choiceRef.current;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const store = injectedStore ?? (await getLocalLocaleStore());
        const stored = await store.getStoredLocale();
        if (!cancelled) choice.applyStored(stored);
      } catch {
        /* keep device locale */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [choice, injectedStore]);

  const setLocale = useCallback(
    (next: Locale) => choice.choose(next),
    [choice],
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
