/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// No globals in this config, so testing-library's auto-cleanup does not run.
afterEach(cleanup);

vi.mock('react-native', () => ({
  View: ({ children, testID }: { children?: unknown; testID?: string }) => (
    <div data-testid={testID}>{children as never}</div>
  ),
  Text: ({ children, testID }: { children?: unknown; testID?: string }) => (
    <span data-testid={testID}>{children as never}</span>
  ),
  Pressable: ({
    onPress,
    children,
    testID,
    accessibilityState,
  }: {
    onPress?: () => void;
    children?: unknown;
    testID?: string;
    accessibilityState?: { selected?: boolean };
  }) => (
    <button
      data-testid={testID}
      data-selected={accessibilityState?.selected ? 'true' : 'false'}
      onClick={onPress}
    >
      {children as never}
    </button>
  ),
  ScrollView: ({
    children,
    testID,
  }: {
    children?: unknown;
    testID?: string;
  }) => <div data-testid={testID}>{children as never}</div>,
  StyleSheet: { create: (styles: unknown) => styles },
  useColorScheme: () => 'light',
}));

// The local DB is a native module (expo-sqlite) that does not load under
// jsdom. Every screen here takes an injected store or repository, so the
// default path is never called; mocking the module keeps it out of the
// import graph instead of asserting against a module that cannot load.
vi.mock('../../db/client', () => ({
  getLocalSqlite: async () => {
    throw new Error('no local db in this test');
  },
}));

const { settingsCopy } = await import('../../i18n/screen-copy');
const { createTranslator } = await import('../../i18n/translate');
const { LocaleContext } = await import('../../i18n/locale-context');
const { SettingsThemeProvider } = await import('./lib/theme-provider');
const { uniwindStubState } = await import('../../test/uniwind-stub');
const { SettingsView } = await import('../../../components/avuny/settings/settings-view');
const { default: LanguageScreen } = await import('./screens/language-screen');
const { default: UnitsScreen } = await import('./screens/units-screen');
const { default: ThemeScreen } = await import('./screens/theme-screen');
const { LocaleProvider } = await import('../../i18n/locale-provider');
const { createInMemoryWorkoutRepository } =
  await import('../workouts/lib/in-memory-repository');

const copy = settingsCopy(createTranslator('en'));

/**
 * The Settings screen (#246). The three rows that do something are
 * asserted by what they *change*, not by what they render: the language
 * row must move the app's locale, the units row must write the same
 * stored key the session's kg/lb toggle writes, and the theme row must
 * drive the scheme the class layer receives. A row that renders and
 * does nothing is the defect this feature exists to avoid.
 */
describe('settings view (#246)', () => {
  function renderView(
    overrides: Partial<Parameters<typeof SettingsView>[0]> = {},
  ) {
    return render(
      <SettingsView
        copy={copy}
        languageValue="English"
        unitsValue="kg"
        themeValue={copy.systemValue}
        onBack={() => undefined}
        onOpenLanguage={() => undefined}
        onOpenUnits={() => undefined}
        onOpenTheme={() => undefined}
        onGettingStarted={() => undefined}
        {...overrides}
      />,
    );
  }

  it('shows the current value of each preference and opens each row', () => {
    const onOpenLanguage = vi.fn();
    const onOpenUnits = vi.fn();
    const onOpenTheme = vi.fn();
    const onGettingStarted = vi.fn();
    renderView({ onOpenLanguage, onOpenUnits, onOpenTheme, onGettingStarted });
    expect(screen.getByText('English')).toBeTruthy();
    expect(screen.getByText('kg')).toBeTruthy();
    expect(screen.getByText(copy.systemValue)).toBeTruthy();
    fireEvent.click(screen.getByTestId('settings-language'));
    fireEvent.click(screen.getByTestId('settings-units'));
    fireEvent.click(screen.getByTestId('settings-theme'));
    fireEvent.click(screen.getByTestId('settings-getting-started'));
    expect(onOpenLanguage).toHaveBeenCalledTimes(1);
    expect(onOpenUnits).toHaveBeenCalledTimes(1);
    expect(onOpenTheme).toHaveBeenCalledTimes(1);
    expect(onGettingStarted).toHaveBeenCalledTimes(1);
  });

  it('has no About row while the app has no real version', () => {
    // Dropped deliberately: the only version this app has is
    // `package.json`'s `0.0.0`, and a row reading `Version 0.0.0` is a
    // placeholder on a screen the owner opens. `lib/version.ts` still
    // pins the read, so the row comes back the day a real version
    // exists. This assertion is what stops it creeping back in the
    // meantime with a number that means nothing.
    renderView();
    expect(screen.queryByTestId('settings-about')).toBeNull();
    expect(screen.queryByText(copy.preferences)).toBeTruthy();
  });
});

describe('language row (#246)', () => {
  it('changes the app language when tapped', async () => {
    const setLocale = vi.fn(async () => undefined);
    render(
      <LocaleContext.Provider value={{ locale: 'en', setLocale }}>
        <LanguageScreen onBack={() => undefined} />
      </LocaleContext.Provider>,
    );
    expect(screen.getByTestId('language-en-check')).toBeTruthy();
    fireEvent.click(screen.getByTestId('language-ar'));
    await vi.waitFor(() => expect(setLocale).toHaveBeenCalledWith('ar'));
  });

  it('marks the language the app is currently in', () => {
    render(
      <LocaleContext.Provider
        value={{ locale: 'ar', setLocale: async () => undefined }}
      >
        <LanguageScreen onBack={() => undefined} />
      </LocaleContext.Provider>,
    );
    expect(screen.getByTestId('language-ar-check')).toBeTruthy();
    expect(screen.queryByTestId('language-en-check')).toBeNull();
  });
});

describe('units row (#246)', () => {
  it('reads the stored unit and writes it through the workout repository', async () => {
    const setWeightUnit = vi.fn(async () => undefined);
    const repository = {
      getWeightUnit: async () => 'kg' as const,
      setWeightUnit,
    } as never;
    render(<UnitsScreen repository={repository} onBack={() => undefined} />);
    await screen.findByTestId('units-kg-check');
    fireEvent.click(screen.getByTestId('units-lb'));
    await screen.findByTestId('units-lb-check');
    await vi.waitFor(() => expect(setWeightUnit).toHaveBeenCalledWith('lb'));
  });

  it('reverts the selection when the write fails', async () => {
    const repository = {
      getWeightUnit: async () => 'kg' as const,
      setWeightUnit: async () => {
        throw new Error('disk full');
      },
    } as never;
    render(<UnitsScreen repository={repository} onBack={() => undefined} />);
    await screen.findByTestId('units-kg-check');
    fireEvent.click(screen.getByTestId('units-lb'));
    // The persisted value is the truth, so the tick goes back to kg.
    await screen.findByTestId('units-kg-check');
    expect(screen.queryByTestId('units-lb-check')).toBeNull();
  });
});

describe('theme row (#246)', () => {
  it('stores the choice and drives the scheme the class layer receives', async () => {
    const written: string[] = [];
    const store = {
      getStoredMode: async () => 'system' as const,
      setStoredMode: async (mode: string) => {
        written.push(mode);
      },
    };
    render(
      <SettingsThemeProvider store={store}>
        <ThemeScreen onBack={() => undefined} />
      </SettingsThemeProvider>,
    );
    await screen.findByTestId('theme-system-check');
    fireEvent.click(screen.getByTestId('theme-dark'));
    await screen.findByTestId('theme-dark-check');
    await vi.waitFor(() => expect(written).toEqual(['dark']));
    // The provider is the single owner of the resolved scheme, and this
    // is the value the uniwind class layer is handed.
    await vi.waitFor(() => expect(uniwindStubState.theme).toBe('dark'));
  });
});

/**
 * The owner's two non-negotiables (#246, handover 7906147983), shown
 * end to end rather than by chaining unit assertions: (1) tapping
 * Language changes the app to Arabic, persisted, and a relaunch reads
 * it again; (2) the Units row and the in-session kg/lb toggle agree
 * both ways because both go through the one repository that owns
 * `local_settings['weight-unit']` (the workout screen reads
 * `getWeightUnit()` on mount and writes `setWeightUnit()` from its
 * toggle; the SQLite implementation's key is pinned in
 * sqlite-repository.test.ts).
 */
describe('non-negotiables (#246)', () => {
  function LocaleProbe() {
    return (
      <LocaleContext.Consumer>
        {({ locale }) => <span data-testid="locale-probe">{locale}</span>}
      </LocaleContext.Consumer>
    );
  }

  it('language tap persists Arabic and a relaunch reads it again', async () => {
    let stored: 'en' | 'ar' | null = null;
    const store = {
      getStoredLocale: async () => stored,
      setStoredLocale: async (locale: 'en' | 'ar') => {
        stored = locale;
      },
    };
    const first = render(
      <LocaleProvider store={store} deviceLocale="en">
        <LanguageScreen onBack={() => undefined} />
        <LocaleProbe />
      </LocaleProvider>,
    );
    await screen.findByTestId('language-en-check');
    expect(screen.getByTestId('locale-probe').textContent).toBe('en');
    fireEvent.click(screen.getByTestId('language-ar'));
    await vi.waitFor(() => expect(stored).toBe('ar'));
    await vi.waitFor(() =>
      expect(screen.getByTestId('locale-probe').textContent).toBe('ar'),
    );
    await screen.findByTestId('language-ar-check');
    first.unmount();

    // Relaunch: a fresh provider over the same store, device still en.
    render(
      <LocaleProvider store={store} deviceLocale="en">
        <LanguageScreen onBack={() => undefined} />
        <LocaleProbe />
      </LocaleProvider>,
    );
    await vi.waitFor(() =>
      expect(screen.getByTestId('locale-probe').textContent).toBe('ar'),
    );
    await screen.findByTestId('language-ar-check');
    expect(screen.queryByTestId('language-en-check')).toBeNull();
  });

  it('units row and the in-session toggle agree both ways', async () => {
    const repository = createInMemoryWorkoutRepository();
    const first = render(
      <UnitsScreen repository={repository} onBack={() => undefined} />,
    );
    await screen.findByTestId('units-kg-check');
    fireEvent.click(screen.getByTestId('units-lb'));
    await screen.findByTestId('units-lb-check');
    // What the workout screen reads when it mounts.
    await vi.waitFor(async () =>
      expect(await repository.getWeightUnit()).toBe('lb'),
    );
    first.unmount();

    // The in-session toggle's write path, then the row again.
    await repository.setWeightUnit('kg');
    render(<UnitsScreen repository={repository} onBack={() => undefined} />);
    await screen.findByTestId('units-kg-check');
    expect(screen.queryByTestId('units-lb-check')).toBeNull();
  });
});
