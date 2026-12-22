/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** Same adapted harness as primitives.test.tsx: RN props to real ARIA. */
vi.mock('react-native', () => {
  type AnyProps = Record<string, unknown> & { children?: ReactNode; style?: unknown };
  const flatten = (style: unknown): Record<string, unknown> =>
    Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : ((style ?? {}) as Record<string, unknown>);
  const state = (s: unknown) => (s ?? {}) as Record<string, boolean | undefined>;
  const aria = (s: Record<string, boolean | undefined>): Record<string, string | undefined> => ({
    'aria-disabled': s.disabled === undefined ? undefined : String(s.disabled),
    'aria-selected': s.selected === undefined ? undefined : String(s.selected),
    'aria-busy': s.busy === undefined ? undefined : String(s.busy),
    'aria-expanded': s.expanded === undefined ? undefined : String(s.expanded),
  });
  return {
    StyleSheet: { create: (styles: unknown) => styles },
    useColorScheme: () => 'light',
    Modal: ({ visible, children }: AnyProps) => (visible ? <div>{children}</div> : null),
    View: ({ accessibilityRole, accessibilityLabel, style, children, testID, ...rest }: AnyProps) => (
      <div
        role={accessibilityRole as string}
        aria-label={accessibilityLabel as string}
        data-testid={testID as string}
        style={flatten(style)}
        {...rest}
      >
        {children}
      </div>
    ),
    Text: ({ accessibilityRole, accessibilityLabel, style, children, ...rest }: AnyProps) => (
      <span
        role={accessibilityRole as string}
        aria-label={accessibilityLabel as string}
        style={flatten(style)}
        {...rest}
      >
        {children}
      </span>
    ),
    Pressable: ({ accessibilityRole, accessibilityLabel, accessibilityState, accessibilityValue, style, children, disabled, onPress, ...rest }: AnyProps) => (
      <div
        role={accessibilityRole as string}
        aria-label={accessibilityLabel as string}
        aria-valuetext={(accessibilityValue as { text?: string } | undefined)?.text}
        style={flatten(style)}
        onClick={disabled ? undefined : (onPress as () => void)}
        {...(aria(state(accessibilityState)) as unknown as React.HTMLAttributes<HTMLDivElement>)}
        {...rest}
      >
        {children}
      </div>
    ),
    TextInput: ({ accessibilityLabel, style, ...rest }: AnyProps) => (
      <textarea aria-label={accessibilityLabel as string} style={flatten(style)} {...rest} />
    ),
    ScrollView: ({ style, children, testID, ...rest }: AnyProps) => (
      <div data-testid={testID as string} style={flatten(style)} {...rest}>
        {children}
      </div>
    ),
    ActivityIndicator: () => <span data-testid="spinner" />,
  };
});

const ui = await import('./index');

function inTheme(node: ReactNode, scheme: 'light' | 'dark' = 'light') {
  return render(<ui.ThemeProvider scheme={scheme}>{node}</ui.ThemeProvider>);
}

afterEach(cleanup);

describe('form kit', () => {
  it('FormField renders its label and error together', () => {
    inTheme(
      <ui.FormField label="Email" error="Enter an email">
        <span>control</span>
      </ui.FormField>,
    );
    expect(screen.getByText('Email')).toBeTruthy();
    expect(screen.getByText('Enter an email')).toBeTruthy();
  });

  it('FormTextArea is multiline and carries its label', () => {
    inTheme(<ui.FormTextArea label="Notes" value="" onChangeText={() => {}} />);
    expect(screen.getByLabelText('Notes').tagName).toBe('TEXTAREA');
  });

  it('FormError announces itself as an alert', () => {
    inTheme(<ui.FormError message="Could not save" />);
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('SubmitButton is inert and busy while submitting', () => {
    const onPress = vi.fn();
    inTheme(<ui.SubmitButton title="Save" onPress={onPress} loading />);
    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-busy')).toBe('true');
    button.click();
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('select', () => {
  it('shows the chosen label and reports a change', () => {
    const onChange = vi.fn();
    inTheme(
      <ui.FormSelect
        label="Units"
        placeholder="Choose"
        closeLabel="Close"
        value="kg"
        options={[
          { value: 'kg', label: 'Kilograms' },
          { value: 'lb', label: 'Pounds' },
        ]}
        onChange={onChange}
      />,
    );
    expect(screen.getByText('Kilograms')).toBeTruthy();
    const trigger = screen.getByRole('button', { name: 'Units' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    // The backdrop is a labelled button, not an unroled pressable (#282).
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
    fireEvent.click(screen.getByText('Pounds'));
    expect(onChange).toHaveBeenCalledWith('lb');
  });

  it('caps the sheet height and scrolls a long option list', () => {
    const options = Array.from({ length: 20 }, (_, index) => ({
      value: `option-${index}`,
      label: `Option ${index}`,
    }));
    inTheme(
      <ui.FormSelect
        label="Muscle"
        placeholder="Choose"
        closeLabel="Close"
        value={null}
        options={options}
        onChange={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Muscle' }));
    const scroll = screen.getByTestId('select-options-scroll');
    expect(scroll.className).toContain('max-h-80');
    expect(screen.getByText('Option 19')).toBeTruthy();
  });

  it('falls back to the placeholder when nothing is chosen', () => {
    inTheme(<ui.FormSelect label="Units" value={null} options={[]} onChange={() => {}} placeholder="Choose units" closeLabel="Close" />);
    expect(screen.getByText('Choose units')).toBeTruthy();
  });
});

describe('list shells', () => {
  it('DataListCard renders title, subtitle and trailing value', () => {
    inTheme(<ui.DataListCard title="Leg day" subtitle="4 exercises" trailing="2h ago" />);
    expect(screen.getByText('Leg day')).toBeTruthy();
    expect(screen.getByText('4 exercises')).toBeTruthy();
    expect(screen.getByText('2h ago')).toBeTruthy();
  });

  it('DataListCard is only pressable when given an action', () => {
    inTheme(<ui.DataListCard title="Static" />);
    expect(screen.queryByRole('button')).toBeNull();
    cleanup();
    const onPress = vi.fn();
    inTheme(<ui.DataListCard title="Tappable" onPress={onPress} />);
    screen.getByRole('button').click();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('DataListMenuRow is a labelled action with its detail', () => {
    const onPress = vi.fn();
    inTheme(<ui.DataListMenuRow label="Export" detail="CSV" onPress={onPress} />);
    screen.getByRole('button', { name: 'Export' }).click();
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText('CSV')).toBeTruthy();
  });
});

describe('screen states', () => {
  it('LoadingScreen is a labelled progressbar, not a bare spinner', () => {
    inTheme(<ui.LoadingScreen message="Loading workouts" />);
    expect(screen.getByRole('progressbar').getAttribute('aria-label')).toBe('Loading workouts');
  });

  it('EmptyStateView offers its action', () => {
    const onAction = vi.fn();
    inTheme(<ui.EmptyStateView title="No workouts yet" body="Start one" actionLabel="Create" onAction={onAction} />);
    screen.getByRole('button', { name: 'Create' }).click();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('ErrorStateView announces the failure and can retry', () => {
    const onRetry = vi.fn();
    inTheme(<ui.ErrorStateView title="Something went wrong" body="Network down" retryLabel="Try again" onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toBeTruthy();
    screen.getByRole('button', { name: 'Try again' }).click();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('tab bar', () => {
  it('marks the active tab selected and reports taps', () => {
    const onSelect = vi.fn();
    inTheme(
      <ui.TabBar
        items={[
          { key: 'workout', label: 'Workout' },
          { key: 'history', label: 'History' },
        ]}
        activeKey="workout"
        onSelect={onSelect}
      />,
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    expect(tabs[1]!.getAttribute('aria-selected')).toBe('false');
    tabs[1]!.click();
    expect(onSelect).toHaveBeenCalledWith('history');
  });
});
