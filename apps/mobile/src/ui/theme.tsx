import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { Uniwind, useCSSVariable } from 'uniwind';
import {
  colorCssVariables,
  colorRoles,
  darkTheme,
  lightTheme,
  type Palette,
  type Theme,
} from './tokens';

/**
 * Theme context (#65 slice 1). One provider, two palettes, and the
 * system scheme as the default so a screen never reads a colour
 * literal. A caller can pin a scheme (tests, captures) without
 * touching the device setting.
 *
 * Since #249 `global.css` is the authored theme file, and this provider
 * builds the colour object from uniwind's `useCSSVariable` - the runtime
 * reading of the same variables the class layer resolves - so
 * `theme.color.primary` and `bg-primary` cannot disagree. The hook's API
 * is unchanged, so the files calling `useTheme()` change zero lines. A
 * variable uniwind cannot resolve (it warns in dev when a variable is
 * neither used in a className nor registered in the theme) falls back to
 * the generated palette for the resolved scheme, which the parity test
 * keeps identical to the CSS; the fallback is named in a dev warning
 * rather than silently painting nothing.
 */
const ThemeContext = createContext<Theme>(lightTheme);
/**
 * The resolved scheme, for the restyle components (issue 150). They read the
 * restyle token set, which is keyed by scheme rather than by role, so they need
 * the same answer this provider already computed instead of asking
 * the platform a second time and being able to disagree with it.
 */
const SchemeContext = createContext<'light' | 'dark'>('light');

let warnedMissing = false;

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
  const variables = useCSSVariable(colorCssVariables);
  const value = useMemo<Theme>(() => {
    const base = resolved === 'dark' ? darkTheme : lightTheme;
    const missing: string[] = [];
    const color = Object.fromEntries(
      colorRoles.map((role, index) => {
        const variable = variables[index];
        if (typeof variable === 'string' && variable !== '') {
          // Hex case normalised to the token module's, so the colour object
          // carries exactly the strings it carried before #249.
          return [
            role,
            variable.startsWith('#') ? variable.toUpperCase() : variable,
          ];
        }
        missing.push(role);
        return [role, base.color[role]];
      }),
    ) as Palette;
    if (missing.length > 0 && !warnedMissing) {
      warnedMissing = true;
      console.warn(
        `theme: useCSSVariable did not resolve ${missing.join(', ')}; ` +
          'falling back to the generated palette for those roles',
      );
    }
    return { ...base, color };
  }, [resolved, variables]);
  return (
    <SchemeContext.Provider value={resolved}>
      <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
    </SchemeContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/** `light` or `dark`, as the nearest ThemeProvider resolved it. */
export function useResolvedScheme(): 'light' | 'dark' {
  return useContext(SchemeContext);
}
