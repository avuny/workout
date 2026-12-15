import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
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
  const value = useMemo(
    () => (resolved === 'dark' ? darkTheme : lightTheme),
    [resolved],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
