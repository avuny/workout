/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Physical-side patterns banned in the primitive layer. `textAlign: 'center'`,
 * `textAlignVertical` and the logical `*Start`/`*End` properties are
 * direction-neutral and stay legal.
 *
 * The third pattern is deliberately broad: any camelCase style key with a
 * `Left`/`Right` segment is physical. The narrower `(margin|padding)(Left|Right)`
 * form it replaced let the whole `border*` family through
 * (`borderLeftWidth`, `borderRightColor`, `borderTopLeftRadius`), which renders
 * Arabic wrong while English looks fine.
 */
const BANNED_DIRECTION_PATTERNS = [
  /textAlign\s*:\s*['"](?:left|right)['"]/,
  /\b(?:left|right)\s*:/,
  /\b[A-Za-z][A-Za-z0-9]*(?:Left|Right)[A-Za-z0-9]*\b/,
] as const;

function physicalSideViolations(source: string): string[] {
  return BANNED_DIRECTION_PATTERNS.filter((pattern) => pattern.test(source)).map(
    (pattern) => String(pattern),
  );
}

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
const { darkPalette, lightPalette } = await import('./tokens');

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
    expect(tokens.color.foreground).toBe(lightPalette.foreground);
    expect(tokens.color.mutedForeground).toBe(lightPalette.mutedForeground);
  });

  it('gives light and dark a full palette each, and they differ', () => {
    expect(Object.keys(darkPalette).sort()).toEqual(Object.keys(lightPalette).sort());
    expect(darkPalette.background).not.toBe(lightPalette.background);
    expect(darkPalette.foreground).not.toBe(lightPalette.foreground);
  });
});

describe('Text', () => {
  // #250: size/line-height and colour are read from the class layer
  // (text-<variant> from the --text-* scale, text-<role> for the tone);
  // theme-parity pins those declarations to the token values, and captures
  // prove the rendered pixel in both schemes.
  it('takes size, line height and colour from the class layer', () => {
    inTheme(<Text variant="heading">Today</Text>);
    expect(screen.getByText('Today').className).toContain('text-heading');
    expect(screen.getByText('Today').className).toContain('text-foreground');
  });

  it('names the same foreground role in dark mode, where the palette swaps', () => {
    inTheme(<Text>Today</Text>, 'dark');
    expect(screen.getByText('Today').className).toContain('text-body');
    expect(screen.getByText('Today').className).toContain('text-foreground');
  });

  it('muted tone uses the muted role, not an opacity trick', () => {
    inTheme(<Text tone="muted">Hint</Text>);
    expect(screen.getByText('Hint').className).toContain('text-muted-foreground');
  });

  it('tone and variant win over a caller colour/size class, as the token style did', () => {
    // Onboarding body/Skip shape: a muted colour class with no tone rendered
    // foreground before the conversion, because the style object overrode
    // the class. Class order alone did not restore that in uniwind (head
    // aa7213f moved the same onboarding pixels), so caller colour/size
    // classes are stripped and tone/variant are the only source (#250).
    inTheme(
      <Text className="text-center text-muted-foreground text-sm underline">
        Skip
      </Text>,
    );
    const className = screen.getByText('Skip').className;
    expect(className).not.toContain('text-muted-foreground');
    expect(className).not.toContain('text-sm');
    expect(className).toContain('text-center');
    expect(className).toContain('underline');
    expect(className.trimEnd().endsWith('text-body text-foreground')).toBe(true);
  });

  it('every tone names its role class', () => {
    const tones = {
      default: 'text-foreground',
      muted: 'text-muted-foreground',
      danger: 'text-destructive',
      success: 'text-success',
      primary: 'text-primary',
      onPrimary: 'text-primary-foreground',
    } as const;
    for (const [tone, role] of Object.entries(tones)) {
      inTheme(<Text tone={tone as keyof typeof tones}>{tone}</Text>);
      expect(screen.getByText(tone).className).toContain(role);
      cleanup();
    }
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

  it('primary variant paints the primary role from the class layer', () => {
    // #250: bg-primary reads the role global.css declares in both
    // schemes; captures prove the rendered pixel in light and dark.
    inTheme(<Button title="Save" onPress={() => {}} />);
    const node = screen.getByRole('button');
    expect(node.className).toContain('bg-primary');
    expect(node.className).toContain('min-h-11');
    expect(node.className).toContain('rounded-md');
    expect(node.className).toContain('px-4');
  });

  it('secondary variant carries the muted fill and hairline border; inert dims', () => {
    inTheme(<Button title="Save" onPress={() => {}} variant="secondary" disabled />);
    const node = screen.getByRole('button');
    expect(node.className).toContain('bg-muted');
    expect(node.className).toContain('border-border');
    expect(node.className).toContain('opacity-60');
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

  it('uses the danger border role when there is an error', () => {
    // #250: border-destructive / border-border from the class layer;
    // captures prove the rendered pixel.
    inTheme(<Input label="Email" value="" onChangeText={() => {}} error="Bad" />);
    const field = screen.getByLabelText('Email');
    expect(field.className).toContain('border-destructive');
    expect(field.className).toContain('bg-card');
    expect(field.className).toContain('min-h-11');
  });

  it('uses the plain border role when there is only a hint', () => {
    inTheme(<Input label="Email" value="" onChangeText={() => {}} hint="We never share it" />);
    expect(screen.getByLabelText('Email').className).toContain('border-border');
  });
});

describe('surfaces', () => {
  it('Card uses the surface colour and the large radius', () => {
    inTheme(<Card testID="card" />);
    const card = screen.getByTestId('card');
    // #250: bg-card / rounded-lg / border-border / p-4 (spacing.lg) /
    // gap-2 (spacing.sm) from the class layer; captures prove the pixel.
    expect(card.className).toContain('bg-card');
    expect(card.className).toContain('rounded-lg');
    expect(card.className).toContain('border-border');
    expect(card.className).toContain('p-4');
    expect(card.className).toContain('gap-2');
  });

  it('Badge paints the danger pair for a danger tone', () => {
    inTheme(<Badge label="Expired" tone="danger" />);
    expect(screen.getByText('Expired').className).toContain('text-destructive');
  });

  it('Separator is a hairline in the border colour', () => {
    const { container } = inTheme(<Separator />);
    const line = container.firstElementChild as HTMLElement;
    // #250: the hairline is read from the class layer (h-px = border.hairline,
    // bg-border = the border role); captures prove the rendered pixel.
    expect(line.className).toBe('bg-border h-px');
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
    const dir = join(process.cwd(), 'components', 'ui');
    const files = readdirSync(dir).filter(
      (f) => f.endsWith('.tsx') && f !== 'primitives.test.tsx',
    );
    expect(files.length).toBeGreaterThanOrEqual(7);
    for (const file of files) {
      const raw = readFileSync(join(dir, file), 'utf8');
      // Comments talk about what the layer must not do; only code counts.
      const source = raw
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
      expect(physicalSideViolations(source), `${file} sets a physical side`).toEqual([]);
    }
  });

  // The guard's own behaviour, so loosening it again fails here rather than
  // silently letting a physical side through. Each family below is a real
  // React Native style key that renders ar wrong while en looks fine.
  it.each([
    "textAlign: 'left'",
    "textAlign: 'right'",
    'marginLeft: 3',
    'paddingRight: 3',
    'borderLeftWidth: 3',
    'borderRightColor: "#000"',
    'borderTopLeftRadius: 3',
    'borderBottomRightRadius: 3',
    'left: 0',
    'right: 0',
    'marginRight: 4',
  ])('bans the physical side in %s', (snippet) => {
    expect(physicalSideViolations(snippet).length).toBeGreaterThan(0);
  });

  it.each([
    "textAlign: 'center'",
    'textAlignVertical: "top"',
    'borderTopStartRadius: 3',
    'borderTopEndRadius: 3',
    'marginStart: 3',
    'paddingEnd: 3',
    'writingDirection: "rtl"',
  ])('leaves the direction-neutral %s legal', (snippet) => {
    expect(physicalSideViolations(snippet)).toEqual([]);
  });
});
