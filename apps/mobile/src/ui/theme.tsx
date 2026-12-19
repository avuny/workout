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
import { useColorScheme } from 'react-native';
import { Uniwind } from 'uniwind';
import { createThemeChoice, type ThemeChoice } from './theme-choice';
import { resolveScheme, type ThemeMode } from './theme-mode';
import type { ThemeStore } from './theme-store';
import { darkTheme, lightTheme, type Theme } from './tokens';

/**
 * Theme context (#65 slice 1). One provider, two palettes, and the
 * system scheme as the default so a screen never reads a colour
 * literal. A caller can pin a scheme (tests, captures) without
 * touching the device setting.
 *
 * A stored choice (#246) selects between the two palettes; it never
 * changes either of them. "system" is the default and reproduces the
 * behaviour the app had before the choice existed, so a device with
 * nothing stored renders exactly what it rendered before.
 */
const ThemeContext = createContext<Theme>(lightTheme);
/**
 * The resolved scheme, for the restyle components (issue 150). They read the
 * restyle token set, which is keyed by scheme rather than by role, so they need
 * the same answer this provider already computed instead of asking the
 * platform a second time and being able to disagree with it.
 */
const SchemeContext = createContext<'light' | 'dark'>('light');
/** The chosen mode and the setter the Settings screen drives (#246). */
const ThemeModeContext = createContext<{
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => Promise<void>;
}>({ mode: 'system', setMode: async () => {} });

export function ThemeProvider({
  children,
  scheme,
  store: injectedStore,
  systemScheme,
}: {
  children: ReactNode;
  /** Pins the resolved scheme (tests, captures); wins over a stored choice. */
  scheme?: 'light' | 'dark';
  store?: ThemeStore;
  /** The device scheme, injectable for tests; defaults to the platform's. */
  systemScheme?: 'light' | 'dark' | null;
}): ReactNode {
  const deviceScheme = useColorScheme();
  const system = systemScheme ?? deviceScheme;
  const [mode, setModeState] = useState<ThemeMode>('system');
  const storeRef = useRef(injectedStore);
  storeRef.current = injectedStore;
  const choiceRef = useRef<ThemeChoice | null>(null);
  if (!choiceRef.current) {
    choiceRef.current = createThemeChoice({
      initial: 'system',
      persist: async (next) => {
        // Imported here, not at module scope: every screen imports this
        // file for `useTheme`, and a static import of the store would pull
        // expo-sqlite into the module graph of every screen and every test
        // that renders one. The store is only needed once someone chooses.
        const store =
          storeRef.current ??
          (await (await import('./local-theme-store')).getLocalThemeStore());
        await store.setStoredMode(next);
      },
      onChange: setModeState,
    });
  }
  const choice = choiceRef.current;

  // First paint follows the system scheme, so nothing waits on the DB; the
  // stored choice lands when it is read (see theme-choice).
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

  const resolved = scheme ?? resolveScheme(mode, system);
  // One owner for the scheme: this provider resolves it, and the uniwind
  // class layer follows the same resolved value (#65 uniwind unit).
  useEffect(() => {
    Uniwind.setTheme(resolved);
    // One line at mount, so a capture run states which scheme the app believed
    // it was in instead of inferring it from pixels. The capture harness reads
    // it back from logcat and prints it beside the images (issue 112).
    console.info(`theme-resolved:${resolved}`);
  }, [resolved]);
  const value = useMemo(
    () => (resolved === 'dark' ? darkTheme : lightTheme),
    [resolved],
  );
  const modeValue = useMemo(() => ({ mode, setMode }), [mode, setMode]);
  return (
    <ThemeModeContext.Provider value={modeValue}>
      <SchemeContext.Provider value={resolved}>
        <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
      </SchemeContext.Provider>
    </ThemeModeContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/** `light` or `dark`, as the nearest ThemeProvider resolved it. */
export function useResolvedScheme(): 'light' | 'dark' {
  return useContext(SchemeContext);
}

/** The stored choice and its setter (#246), for the Settings screen. */
export function useThemeMode(): {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => Promise<void>;
} {
  return useContext(ThemeModeContext);
}
