/**
 * Vitest stand-in for uniwind (#65 uniwind unit). The real package resolves
 * classNames at bundle time through Metro and its ESM entry does not load
 * under vitest/jsdom, so tests alias `uniwind` here (vitest.config.ts).
 * setTheme records the resolved scheme so a test can prove ThemeProvider
 * drives the class layer; nothing renders from it.
 */
export const uniwindStubState: { theme: string | null } = { theme: null };

export const Uniwind = {
  setTheme(theme: 'light' | 'dark' | 'system'): void {
    uniwindStubState.theme = theme;
  },
};
