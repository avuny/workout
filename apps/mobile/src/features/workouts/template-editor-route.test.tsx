/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

/**
 * This test lives under src/, not beside the route in app/: every file in
 * the expo-router routes directory is a route, so a test there is bundled
 * by Metro and its vitest/vite imports kill the Android bundle
 * (SyntaxError: vite/dist/node/module-runner.js import.meta.resolve).
 *
 * #220 residual: PR #218 styled the editor view, but the route outside the
 * tabs group still rendered a plain ScrollView — platform light background
 * in the dark scheme and content under the status bar. The route must paint
 * the theme background and take the top safe-area inset in every state.
 */
const h = vi.hoisted(() => ({ params: {} as Record<string, string> }));

vi.mock('expo-router', () => ({
  useRouter: () => ({ back: vi.fn() }),
  useLocalSearchParams: () => h.params,
}));
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }),
}));
vi.mock('react-native', () => {
  const flatten = (style: unknown): Record<string, unknown> | undefined => {
    if (!style) return undefined;
    if (Array.isArray(style)) return Object.assign({}, ...style.map(flatten));
    return style as Record<string, unknown>;
  };
  return {
    ScrollView: ({
      style,
      contentContainerStyle,
      keyboardShouldPersistTaps,
      children,
    }: {
      style?: unknown;
      contentContainerStyle?: unknown;
      keyboardShouldPersistTaps?: string;
      children?: unknown;
    }) => (
      <div
        data-testid="route-scroll"
        data-persist-taps={keyboardShouldPersistTaps}
        data-style={JSON.stringify(flatten(style))}
        data-content-style={JSON.stringify(flatten(contentContainerStyle))}
      >
        {children as never}
      </div>
    ),
    View: ({ children }: { children?: unknown }) => (
      <div>{children as never}</div>
    ),
    Text: ({
      style,
      children,
      accessibilityRole,
    }: {
      style?: unknown;
      children?: unknown;
      accessibilityRole?: string;
    }) => (
      <span
        role={accessibilityRole}
        data-style={JSON.stringify(flatten(style))}
      >
        {children as never}
      </span>
    ),
    useColorScheme: () => 'dark',
  };
});
vi.mock('../auth', () => ({
  loadLocalSession: async () => null,
}));
vi.mock('../workout-templates', () => ({
  getLocalWorkoutTemplateRepository: async () => ({
    get: async () => null,
  }),
  resolveWorkoutTemplateOwner: async () => 'owner',
  WorkoutTemplateEditorScreen: () => <div data-testid="editor-screen" />,
}));
vi.mock('../workouts', () => ({
  getLocalWorkoutRepository: async () => ({
    listPickerExercises: async () => [],
  }),
}));
vi.mock('../../i18n', () => ({ useLocale: () => ({ locale: 'en' }) }));

const { default: Screen } = await import('../../../app/template-editor');
const { ThemeProvider } = await import('../../../components/ui/theme');
const { darkTheme } = await import('../../../components/ui/tokens');

function renderRoute() {
  return render(
    <ThemeProvider scheme="dark">
      <Screen />
    </ThemeProvider>,
  );
}

function expectThemedRoute() {
  const scroll = screen.getByTestId('route-scroll');
  expect(JSON.parse(scroll.dataset.style ?? '{}')).toMatchObject({
    backgroundColor: darkTheme.color.background,
  });
  // Inset 24 + spacing.xl 24, less the editor view's own lg (16) top padding.
  expect(JSON.parse(scroll.dataset.contentStyle ?? '{}')).toMatchObject({
    paddingTop: 32,
  });
  // The title field is at the top of this shell and Add exercise, Save and
  // Cancel are below it, so the first tap after typing must land rather than be
  // swallowed by the keyboard dismissing itself (#268). The capture harness hit
  // exactly that on the device: "Add exercise did not open the picker (attempt
  // 1)" (#241, run 50594346329).
  expect(scroll.dataset.persistTaps).toBe('handled');
}

describe('template editor route shell (#220)', () => {
  it('paints the dark background and clears the status bar while loading', () => {
    h.params = {};
    renderRoute();
    expectThemedRoute();
  });

  it('keeps the themed shell once the editor is ready', async () => {
    h.params = {};
    renderRoute();
    await screen.findByTestId('editor-screen');
    expectThemedRoute();
  });

  it('keeps the themed shell on the load-error state', async () => {
    h.params = { templateId: 'missing' };
    renderRoute();
    await screen.findByRole('alert');
    expectThemedRoute();
  });
});
