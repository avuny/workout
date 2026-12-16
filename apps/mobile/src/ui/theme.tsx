import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { Uniwind } from 'uniwind';
import { darkTheme, lightTheme, type Theme } from './tokens';

/**
 * Theme context (#65 slice 1). One provider, two palettes, and the
 * system scheme as the default so a screen never reads a colour
 * literal. A caller can pin a scheme (tests, captures) without
 * touching the device setting.
 */
const ThemeContext = createContext<Theme>(lightTheme);

export function ThemeProvider({
  children,
  scheme,
}: {
  children: ReactNode;
  scheme?: 'light' | 'dark';
}): ReactNode {
  const system = useColorScheme();
  const resolved = scheme ?? (system === 'dark' ? 'dark' : 'light');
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
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
