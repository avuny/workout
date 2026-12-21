/**
 * Vitest stand-in for uniwind (#65 uniwind unit). The real package resolves
 * classNames at bundle time through Metro and its ESM entry does not load
 * under vitest/jsdom, so tests alias `uniwind` here (vitest.config.ts).
 * setTheme records the resolved scheme so a test can prove ThemeProvider
 * drives the class layer; nothing renders from it.
 *
 * useCSSVariable (#249) reads the authored `global.css` directly - the same
 * file the real hook resolves at runtime - and re-renders subscribers when
 * setTheme changes the scheme, mirroring the real listener. A variable the
 * CSS does not declare returns undefined, as the real hook does.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useSyncExternalStore } from 'react';

export const uniwindStubState: { theme: string | null } = { theme: null };

const listeners = new Set<() => void>();

export const Uniwind = {
  setTheme(theme: 'light' | 'dark' | 'system'): void {
    if (uniwindStubState.theme === theme) return;
    uniwindStubState.theme = theme;
    listeners.forEach((listener) => listener());
  },
};

function declaredVariables(): Record<'light' | 'dark', Record<string, string>> {
  const css = readFileSync(join(process.cwd(), 'global.css'), 'utf8');
  const byScheme = { light: {}, dark: {} } as Record<
    'light' | 'dark',
    Record<string, string>
  >;
  for (const scheme of ['light', 'dark'] as const) {
    const block =
      css.match(new RegExp(`@variant ${scheme} \\{([^}]*)\\}`))?.[1] ?? '';
    for (const match of block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
      byScheme[scheme][match[1]] = match[2].trim();
    }
  }
  return byScheme;
}

const variables = declaredVariables();
let snapshot: { key: string; values: (string | undefined)[] } | null = null;

export function useCSSVariable(names: string[]): (string | undefined)[] {
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const getSnapshot = () => {
    const theme = uniwindStubState.theme === 'dark' ? 'dark' : 'light';
    const key = `${theme}:${names.join(',')}`;
    if (snapshot?.key !== key) {
      snapshot = { key, values: names.map((name) => variables[theme][name]) };
    }
    return snapshot.values;
  };
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
