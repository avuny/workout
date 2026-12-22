/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The entry guard's loading state (#131): while the session, guest and
 * onboarding checks are still pending, `app/index.tsx` renders the
 * catalogue's `common.loading` through the themed `Text`, so an Arabic
 * user sees the shipped Arabic copy and dark scheme paints the theme
 * foreground instead of platform black. The guard's stores are mocked
 * with promises that never settle, which holds the route at `null` —
 * exactly the state under test — without touching auth behaviour.
 */
vi.mock('react-native', () => {
  type AnyProps = Record<string, unknown> & { children?: ReactNode; style?: unknown };
  const flatten = (style: unknown): CSSProperties =>
    (Array.isArray(style)
      ? Object.assign({}, ...style.map(flatten))
      : ((style ?? {}) as Record<string, unknown>)) as CSSProperties;
  return {
    StyleSheet: { create: (styles: unknown) => styles },
    useColorScheme: () => 'dark',
    View: ({ style, children, className }: AnyProps) => (
      <div className={className as string} style={flatten(style)}>{children}</div>
    ),
    Text: ({ style, children, className }: AnyProps) => (
      <span className={className as string} style={flatten(style)}>{children}</span>
    ),
  };
});
vi.mock('expo-router', () => ({ Redirect: () => null }));
const pending = () => new Promise<never>(() => {});
vi.mock('../auth', () => ({
  expoSecureTokenStore: pending,
  revalidateLocalSession: pending,
}));
vi.mock('../onboarding', () => ({
  expoOnboardingStore: pending,
  isOnboardingDue: pending,
}));
vi.mock('../auth/lib/guest', () => ({
  entryDestination: () => '/(tabs)/workout',
  expoGuestStore: pending,
  loadGuestSession: pending,
}));

const { default: Index } = await import('../../../app/index');
const { LocaleContext } = await import('../../i18n/locale-context');
const { translate } = await import('../../i18n/translate');
const { ThemeProvider } = await import('../../../components/ui/theme');
const { darkPalette } = await import('../../../components/ui/tokens');

const rgb = (hex: string): string => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

afterEach(cleanup);

describe('entry loading state (#131)', () => {
  it('renders the shipped Arabic common.loading copy in the ar locale', () => {
    render(
      <LocaleContext.Provider value={{ locale: 'ar', setLocale: async () => {} }}>
        <Index />
      </LocaleContext.Provider>,
    );
    expect(screen.getByText(translate('ar', 'common.loading'))).toBeTruthy();
    expect(screen.queryByText(translate('en', 'common.loading'))).toBeNull();
  });

  it('paints the loading copy with the dark theme foreground, not platform black', () => {
    render(
      <ThemeProvider scheme="dark">
        <LocaleContext.Provider value={{ locale: 'ar', setLocale: async () => {} }}>
          <Index />
        </LocaleContext.Provider>
      </ThemeProvider>,
    );
    const copy = screen.getByText(translate('ar', 'common.loading'));
    // #250: the foreground role class carries the colour; global.css
    // swaps its value in dark, pinned to darkPalette by theme-parity.
    expect(copy.className).toContain('text-foreground');
    expect(copy.parentElement?.style.backgroundColor).toBe(rgb(darkPalette.background));
  });

  it('still renders the English copy in the en locale', () => {
    render(<Index />);
    expect(screen.getByText(translate('en', 'common.loading'))).toBeTruthy();
  });
});
