/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Render evidence for the #65 slice 1 primitive layer. react-native is
 * adapted to host elements here rather than stubbed flat, so the
 * accessibility props the components set are assertable as real ARIA
 * (role, aria-disabled, aria-invalid) instead of being invisible. This
 * proves what each component renders and which token it resolves; it
 * does not prove native layout, and device captures remain the
 * acceptance bar, named as owed on the PR.
 */
vi.mock('react-native', () => {
  type AnyProps = Record<string, unknown> & { children?: ReactNode; style?: unknown };
  const flatten = (style: unknown): CSSProperties =>
    (Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : (style ?? {})) as CSSProperties;
  const state = (s: unknown) => (s ?? {}) as Record<string, boolean | undefined>;
  return {
    StyleSheet: { create: (styles: unknown) => styles },
    useColorScheme: () => 'light',
    View: ({ accessibilityRole, style, children, testID, ...rest }: AnyProps) => (
      <div role={accessibilityRole as string} data-testid={testID as string} style={flatten(style)} {...rest}>
        {children}
      </div>
    ),
    Text: ({ style, children, ...rest }: AnyProps) => (
      <span style={flatten(style)} {...rest}>
        {children}
      </span>
    ),
    Pressable: ({ accessibilityRole, accessibilityState, style, children, disabled, onPress, testID, ...rest }: AnyProps) => {
      const s = state(accessibilityState);
      return (
        <div
          role={accessibilityRole as string}
          aria-disabled={s.disabled ? 'true' : undefined}
          aria-busy={s.busy ? 'true' : undefined}
          data-testid={testID as string}
          style={flatten(style)}
          onClick={disabled ? undefined : (onPress as () => void)}
          {...rest}
        >
          {children}
        </div>
      );
    },
    TextInput: ({ accessibilityLabel, accessibilityState, style, placeholderTextColor: _ptc, ...rest }: AnyProps) => {
      const s = state(accessibilityState);
      return (
        <input
          aria-label={accessibilityLabel as string}
          aria-invalid={s.invalid ? 'true' : undefined}
          style={flatten(style)}
          {...rest}
        />
      );
    },
    ActivityIndicator: () => <span data-testid="spinner" />,
  };
});

const { Badge, Button, Card, Input, Separator, Skeleton, Text, ThemeProvider } = await import('./index');
const { darkPalette, lightPalette, radius, type } = await import('./tokens');

const rgb = (hex: string): string => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

function inTheme(ui: ReactNode, scheme: 'light' | 'dark' = 'light') {
  return render(<ThemeProvider scheme={scheme}>{ui}</ThemeProvider>);
}

afterEach(cleanup);

describe('tokens', () => {
  it('keeps the exported names the existing screens compile against', async () => {
    const tokens = await import('./tokens');
    expect(tokens.spacing.lg).toBe(16);
    expect(tokens.type.body).toBe(14);
    expect(tokens.weight.bold).toBe('700');
    expect(tokens.color.text).toBe(lightPalette.text);
    expect(tokens.color.muted).toBe(lightPalette.textMuted);
  });

  it('gives light and dark a full palette each, and they differ', () => {
    expect(Object.keys(darkPalette).sort()).toEqual(Object.keys(lightPalette).sort());
    expect(darkPalette.background).not.toBe(lightPalette.background);
    expect(darkPalette.text).not.toBe(lightPalette.text);
  });
});

describe('Text', () => {
  it('takes size, line height and colour from the theme', () => {
    inTheme(<Text variant="heading">Today</Text>);
    const node = screen.getByText('Today');
    expect(node.style.fontSize).toBe(`${type.heading}px`);
    expect(node.style.color).toBe(rgb(lightPalette.text));
  });

  it('follows the palette into dark mode', () => {
    inTheme(<Text>Today</Text>, 'dark');
    expect(screen.getByText('Today').style.color).toBe(rgb(darkPalette.text));
  });

  it('muted tone uses the muted colour, not an opacity trick', () => {
    inTheme(<Text tone="muted">Hint</Text>);
    expect(screen.getByText('Hint').style.color).toBe(rgb(lightPalette.textMuted));
  });
});

describe('Button', () => {
  it('fires onPress when enabled', () => {
    const onPress = vi.fn();
    inTheme(<Button title="Save" onPress={onPress} />);
    screen.getByRole('button').click();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is inert when disabled and says so to assistive tech', () => {
    const onPress = vi.fn();
    inTheme(<Button title="Save" onPress={onPress} disabled />);
    const node = screen.getByRole('button');
    expect(node.getAttribute('aria-disabled')).toBe('true');
    node.click();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('is inert while loading and shows the spinner', () => {
    const onPress = vi.fn();
    inTheme(<Button title="Save" onPress={onPress} loading />);
    const node = screen.getByRole('button');
    expect(node.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByTestId('spinner')).toBeTruthy();
    node.click();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('primary variant paints the light primary colour', () => {
    inTheme(<Button title="Save" onPress={() => {}} />);
    expect(screen.getByRole('button').style.backgroundColor).toBe(rgb(lightPalette.primary));
  });

  it('primary variant paints the dark primary colour in dark mode', () => {
    inTheme(<Button title="Save" onPress={() => {}} />, 'dark');
    expect(screen.getByRole('button').style.backgroundColor).toBe(rgb(darkPalette.primary));
  });
});

describe('Input', () => {
  it('labels the field for assistive tech', () => {
    inTheme(<Input label="Email" value="" onChangeText={() => {}} />);
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });

  it('shows the error and marks the field invalid', () => {
    inTheme(<Input label="Email" value="" onChangeText={() => {}} error="Enter an email" />);
    expect(screen.getByText('Enter an email')).toBeTruthy();
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true');
  });

  it('uses the danger border when there is an error', () => {
    inTheme(<Input label="Email" value="" onChangeText={() => {}} error="Bad" />);
    expect(screen.getByLabelText('Email').style.borderColor).toBe(rgb(lightPalette.danger));
  });

  it('uses the plain border when there is only a hint', () => {
    inTheme(<Input label="Email" value="" onChangeText={() => {}} hint="We never share it" />);
    expect(screen.getByLabelText('Email').style.borderColor).toBe(rgb(lightPalette.border));
  });
});

describe('surfaces', () => {
  it('Card uses the surface colour and the large radius', () => {
    inTheme(<Card testID="card" />);
    const card = screen.getByTestId('card');
    expect(card.style.backgroundColor).toBe(rgb(lightPalette.surface));
    expect(card.style.borderRadius).toBe(`${radius.lg}px`);
  });

  it('Badge paints the danger pair for a danger tone', () => {
    inTheme(<Badge label="Expired" tone="danger" />);
    expect(screen.getByText('Expired').style.color).toBe(rgb(lightPalette.danger));
  });

  it('Separator is a hairline in the border colour', () => {
    const { container } = inTheme(<Separator />);
    const line = container.firstElementChild as HTMLElement;
    expect(line.style.height).toBe('1px');
    expect(line.style.backgroundColor).toBe(rgb(lightPalette.border));
  });

  it('Skeleton exposes a progressbar role rather than silent emptiness', () => {
    inTheme(<Skeleton height={24} />);
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });
});

describe('direction safety (en and ar from the same components)', () => {
  it('sets no physical left/right or text alignment in the primitive layer', async () => {
    // RTL comes from the platform's writing direction, so the layer must
    // not bake a side in. A physical `marginLeft` or `textAlign: 'left'`
    // here would render ar wrong while en looked fine, which is the exact
    // failure this guard exists to make impossible.
    const { readFileSync, readdirSync } = await import('node:fs');
    const { join } = await import('node:path');
    // vitest runs with the package as cwd; jsdom has no file: import.meta.url.
    const dir = join(process.cwd(), 'src', 'ui');
    const files = readdirSync(dir).filter(
      (f) => f.endsWith('.tsx') && f !== 'primitives.test.tsx',
    );
    expect(files.length).toBeGreaterThanOrEqual(7);
    // Only physical sides are banned: `textAlign: 'center'` and
    // `textAlignVertical` are direction-neutral and legitimate.
    const banned = [
      /textAlign\s*:\s*['"](?:left|right)['"]/,
      /\b(?:margin|padding)(?:Left|Right)\b/,
      /\b(?:left|right)\s*:/,
    ];
    for (const file of files) {
      const raw = readFileSync(join(dir, file), 'utf8');
      // Comments talk about what the layer must not do; only code counts.
      const source = raw
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
      for (const pattern of banned) {
        expect(pattern.test(source), `${file} sets ${pattern}`).toBe(false);
      }
    }
  });
});
