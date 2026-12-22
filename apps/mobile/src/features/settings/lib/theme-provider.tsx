import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ThemeProvider } from '../../../../components/ui/theme';
import { createThemeChoice, type ThemeChoice } from './theme-choice';
import type { ThemeMode } from './theme-mode';
import type { ThemeStore } from './theme-store';

/**
 * The stored theme choice (#246), carried in the settings feature and
 * driving the ui layer's ThemeProvider through its `scheme` prop.
 *
 * `apps/mobile/components/ui/` is 033's layer exclusively (coordinator
 * 7906147983), so the choice logic lives here rather than in
 * `ui/theme.tsx`: this provider reads the stored mode, hands the
 * resolved scheme down as a prop, and the ui provider stays the single
 * owner of what that scheme paints. "system" passes no scheme, which
 * is exactly the behaviour the app had before the choice existed.
 *
 * The store is imported lazily: the root layout mounts this provider,
 * and a static import would pull expo-sqlite into the module graph of
 * every screen and every test that renders one.
 */
const ThemeModeContext = createContext<{
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => Promise<void>;
}>({ mode: 'system', setMode: async () => {} });

export function SettingsThemeProvider({
  children,
  store: injectedStore,
}: {
  children: ReactNode;
  store?: ThemeStore;
}): ReactNode {
  const [mode, setModeState] = useState<ThemeMode>('system');
  const storeRef = useRef(injectedStore);
  storeRef.current = injectedStore;
  const choiceRef = useRef<ThemeChoice | null>(null);
  if (!choiceRef.current) {
    choiceRef.current = createThemeChoice({
      initial: 'system',
      persist: async (next) => {
        const store =
          storeRef.current ??
          (await (await import('./local-theme-store')).getLocalThemeStore());
        await store.setStoredMode(next);
      },
      onChange: setModeState,
    });
  }
  const choice = choiceRef.current;

  // First paint follows the system scheme, so nothing waits on the DB;
  // the stored choice lands when it is read (see theme-choice).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const store =
          injectedStore ??
          (await (await import('./local-theme-store')).getLocalThemeStore());
        const stored = await store.getStoredMode();
        if (!cancelled) choice.applyStored(stored);
      } catch {
        /* keep following the system scheme */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [choice, injectedStore]);

  const setMode = useCallback(
    (next: ThemeMode) => choice.choose(next),
    [choice],
  );
  const modeValue = useMemo(() => ({ mode, setMode }), [mode, setMode]);

  return (
    <ThemeModeContext.Provider value={modeValue}>
      <ThemeProvider scheme={mode === 'system' ? undefined : mode}>
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
}

/** The stored choice and its setter (#246), for the Settings screen. */
export function useThemeMode(): {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => Promise<void>;
} {
  return useContext(ThemeModeContext);
}
