/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  AvatarChip,
  BrandMark,
  Checkbox,
  DestructiveButton,
  GhostButton,
  HeroBand,
  OtpField,
  OutlineButton,
  PrimaryButton,
  Segmented,
  TextField,
} from './index';

/**
 * The kit exists so a screen composes components instead of typing geometry.
 * These assertions pin the geometry and the states the spec names, because a
 * primitive that loses its 48pt height or its disabled state is exactly the
 * kind of regression that looks fine in a diff and wrong on a device.
 */
(globalThis as { __DEV__?: boolean }).__DEV__ = false;

vi.mock('react-native', () => {
  type AnyProps = Record<string, unknown> & { style?: unknown; children?: unknown };
  const box = (tag: 'div' | 'span') =>
    ({ style, children, ...rest }: AnyProps) => {
      const Tag = tag;
      const { accessibilityRole, accessibilityLabel, testID, onLayout, ...domRest } = rest as Record<string, unknown>;
      return (
        <Tag
          data-style={JSON.stringify(style)}
          data-testid={testID as string}
          data-role={accessibilityRole as string}
          aria-label={accessibilityLabel as string}
          // jsdom has no layout, so a click stands in for the row measuring
          // itself at 272pt - a 320pt phone inside 24pt screen padding
          // (issue 142). Only components that pass onLayout get the handler.
          onClick={
            onLayout
              ? () =>
                  (onLayout as (e: unknown) => void)({
                    nativeEvent: { layout: { width: 272 } },
                  })
              : undefined
          }
          {...(domRest as object)}
        >
          {children as never}
        </Tag>
      );
    };
  return {
    View: box('div'),
    Image: ({ accessibilityLabel }: { accessibilityLabel?: string }) => (
      <span aria-label={accessibilityLabel} data-testid="brand-mark-image" />
    ),
    Text: box('span'),
    // testID becomes data-testid, the way the box helper does it: the real
    // platform exposes testID to the accessibility tree, and a mock that drops
    // it cannot tell an input from the box around it (#271).
    TextInput: ({ style, accessibilityLabel, onChangeText, onFocus, onBlur, autoFocus, testID, ...rest }: AnyProps) => (
      <input
        data-testid={testID as string}
        aria-label={accessibilityLabel as string}
        data-autofocus={autoFocus === undefined ? undefined : String(autoFocus)}
        data-style={JSON.stringify(style)}
        onChange={(event) =>
          (onChangeText as ((text: string) => void) | undefined)?.(event.target.value)
        }
        onFocus={onFocus as never}
        onBlur={onBlur as never}
        {...(rest as object)}
      />
    ),
    StyleSheet: { create: (styles: unknown) => styles },
    ActivityIndicator: () => <span data-testid="spinner" />,
    Pressable: ({
      onPress,
      children,
      className,
      style,
      disabled,
      accessibilityState,
      accessibilityRole,
      accessibilityLabel,
      testID,
      focusable,
    }: {
      onPress?: () => void;
      focusable?: boolean;
      children?: unknown;
      className?: string;
      style?: unknown;
      disabled?: boolean;
      accessibilityState?: unknown;
      accessibilityRole?: string;
      accessibilityLabel?: string;
      testID?: string;
    }) => (
      <button
        type="button"
        className={className}
        data-testid={testID}
        onClick={disabled ? undefined : onPress}
        data-style={JSON.stringify(typeof style === 'function' ? style({ pressed: false }) : style)}
        data-state={JSON.stringify(accessibilityState)}
        data-role={accessibilityRole}
        data-focusable={focusable === undefined ? undefined : String(focusable)}
        aria-label={accessibilityLabel}
      >
        {children as never}
      </button>
    ),
  };
});

afterEach(() => cleanup());

describe('design kit', () => {
  it('renders the four buttons with their spec geometry and states', () => {
    render(
      <div>
        <PrimaryButton title="Sign In" onPress={() => {}} testID="primary" />
        <GhostButton title="Continue to App" onPress={() => {}} testID="ghost" />
        <OutlineButton title="Start" onPress={() => {}} testID="outline" />
        <DestructiveButton title="Sign Out" onPress={() => {}} testID="destructive" />
      </div>,
    );
    // #250: geometry is on the class layer — h-12 is the 48pt height and
    // rounded-pill radius.pill 999, the values the style objects carried.
    // Outline height is a caller prop, so it stays a style object.
    const primary = screen.getByTestId('primary');
    expect(primary.className).toContain('h-12');
    expect(primary.className).toContain('rounded-pill');
    expect(screen.getByTestId('ghost').className).toContain('h-12');
    expect(screen.getByTestId('outline').dataset.style).toContain('"height":40');
    expect(screen.getByTestId('outline').className).toContain('rounded-pill');
    expect(screen.getByTestId('destructive').className).toContain('h-12');
  });

  it('marks a disabled button inert and unpressable', () => {
    const onPress = vi.fn();
    render(<PrimaryButton title="Sign In" onPress={onPress} disabled testID="p" />);
    const button = screen.getByTestId('p');
    expect(button.dataset.state).toContain('"disabled":true');
    fireEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('keeps a disabled destructive button unpressable', () => {
    const onPress = vi.fn();
    render(<DestructiveButton title="Sign Out" onPress={onPress} disabled testID="d" />);
    const button = screen.getByTestId('d');
    expect(button.dataset.state).toContain('"disabled":true');
    fireEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('keeps a loading destructive button unpressable', () => {
    const onPress = vi.fn();
    render(<DestructiveButton title="Sign Out" onPress={onPress} loading testID="d" />);
    const button = screen.getByTestId('d');
    expect(button.dataset.state).toContain('"busy":true');
    fireEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('shows a spinner and a busy state while loading', () => {
    render(<PrimaryButton title="Signing in…" onPress={() => {}} loading testID="p" />);
    expect(screen.getByTestId('spinner')).toBeDefined();
    expect(screen.getByTestId('p').dataset.state).toContain('"busy":true');
  });

  it('renders the hero band with its title, subtitle and the brand mark', () => {
    render(
      <HeroBand title="Welcome Back" subtitle="Continue your journey." testID="hero">
        <span>sheet</span>
      </HeroBand>,
    );
    expect(screen.getByText('Welcome Back')).toBeDefined();
    expect(screen.getByText('Continue your journey.')).toBeDefined();
    expect(screen.getByLabelText('Avuny Workout')).toBeDefined();
    expect(screen.getByText('sheet')).toBeDefined();
  });

  it('swaps the active segment on press', () => {
    const onChange = vi.fn();
    render(
      <Segmented
        options={[
          { value: 'login', label: 'Log In' },
          { value: 'signup', label: 'Sign Up' },
        ]}
        value="login"
        onChange={onChange}
        testID="seg"
      />,
    );
    fireEvent.click(screen.getByText('Sign Up'));
    expect(onChange).toHaveBeenCalledWith('signup');
  });

  it('renders one OTP box per digit', () => {
    render(<OtpField digitLabel={(digit, total) => `Digit ${digit} of ${total}`} value="730528" onChange={() => {}} />);
    expect(screen.getAllByLabelText(/Digit \d of 6/)).toHaveLength(6);
  });

  it('keeps Android autofill off a one-time code (140)', () => {
    // Six digits that expire in ten minutes are not something to remember or to
    // fill from a profile, and the platform's suggestion bar sits over the
    // keyboard on this screen. Both mechanisms are named because on Android
    // they are separate ones.
    render(<OtpField digitLabel={(digit, total) => `Digit ${digit} of ${total}`} value="" onChange={() => {}} />);
    for (const input of screen.getAllByLabelText(/Digit \d of 6/)) {
      expect(input.getAttribute('importantForAutofill')).toBe('no');
      expect(input.getAttribute('autoComplete')).toBe('off');
    }
  });

  it('gives OTP boxes no pressable ancestor to paint a highlight (140)', () => {
    // The grey rectangle on the empty first box survived wrapper fill,
    // transparent input, autofill exclusion, a one-point input and a
    // non-focusable pressable. The input fills the box, so there is no
    // pressable at all; the plain wrapper only clips to the radius.
    const { container } = render(<OtpField digitLabel={(digit, total) => `Digit ${digit} of ${total}`} value="" onChange={() => {}} />);
    expect(container.querySelectorAll('button')).toHaveLength(0);
    for (const input of screen.getAllByLabelText(/Digit \d of 6/)) {
      // #250: the clip is on the class layer now — overflow-hidden and
      // rounded-md (radius.md 12), the values the style object carried.
      expect((input.parentElement as HTMLElement).className).toContain('overflow-hidden');
      expect((input.parentElement as HTMLElement).className).toContain('rounded-md');
      expect(input.className).toContain('h-14');
      expect(input.className).toContain('bg-muted');
    }
  });

  it('shrinks the boxes to a narrow row instead of clipping the first (142)', () => {
    // Six 48pt boxes plus five 8pt gaps are 328pt: on a 320pt phone the
    // first box ran off the left edge. At a 272pt row each box is
    // floor((272 - 40) / 6) = 38pt, so the row is 268pt and fits.
    const { container } = render(<OtpField digitLabel={(digit, total) => `Digit ${digit} of ${total}`} value="" onChange={() => {}} testID="otp" />);
    const width = () =>
      JSON.parse(screen.getByLabelText('Digit 1 of 6').dataset.style as string).width as number;
    expect(width()).toBe(48);
    fireEvent.click(screen.getByTestId('otp'));
    expect(width()).toBe(38);
    expect(container.querySelectorAll('input')).toHaveLength(6);
  });

  it('focuses box one on arrival in both directions (168)', () => {
    render(<OtpField digitLabel={(digit, total) => `Digit ${digit} of ${total}`} value="" onChange={() => {}} />);
    const inputs = screen.getAllByLabelText(/Digit \d of 6/);
    expect(inputs[0].getAttribute('data-autofocus')).toBe('true');
    for (const input of inputs.slice(1)) {
      expect(input.getAttribute('data-autofocus')).toBe('false');
    }
  });

  it('spreads a pasted code across the boxes instead of truncating it', () => {
    const onChange = vi.fn();
    const onComplete = vi.fn();
    render(<OtpField digitLabel={(digit, total) => `Digit ${digit} of ${total}`} value="" onChange={onChange} onComplete={onComplete} />);
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '482915' } });
    expect(onChange).toHaveBeenCalledWith('482915');
    expect(onComplete).toHaveBeenCalledWith('482915');
  });

  it('does not call onComplete until every box is filled', () => {
    const onComplete = vi.fn();
    render(<OtpField digitLabel={(digit, total) => `Digit ${digit} of ${total}`} value="48291" onChange={() => {}} onComplete={onComplete} />);
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '48291' } });
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('rings only the focused box and leaves the rest hairline', () => {
    render(<OtpField digitLabel={(digit, total) => `Digit ${digit} of ${total}`} value="48" onChange={() => {}} />);
    fireEvent.focus(screen.getByLabelText('Digit 3 of 6'));
    const border = (label: string) =>
      JSON.parse(screen.getByLabelText(label).dataset.style as string).borderWidth as number;
    expect(border('Digit 3 of 6')).toBe(1.5);
    expect(border('Digit 4 of 6')).toBe(1);
    expect(border('Digit 1 of 6')).toBe(1);
  });

  it('toggles the checkbox through its row', () => {
    const onChange = vi.fn();
    render(<Checkbox checked={false} onChange={onChange} label="Remember me" />);
    fireEvent.click(screen.getByLabelText('Remember me'));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('gives the avatar chip two targets, select and remove, with caller copy', () => {
    const onSelect = vi.fn();
    const onRemove = vi.fn();
    // Copy is required, never defaulted (#282): Arabic labels prove no
    // English string is baked into the component.
    render(
      <AvatarChip
        label="alex@avuny.fit"
        selectLabel="استخدام alex@avuny.fit"
        removeLabel="إزالة alex@avuny.fit"
        onSelect={onSelect}
        onRemove={onRemove}
      />,
    );
    fireEvent.click(screen.getByLabelText('استخدام alex@avuny.fit'));
    const remove = screen.getByLabelText('إزالة alex@avuny.fit');
    // The remove target is a real 44x44pt box, not a glyph with hitSlop.
    expect(remove.className).toContain('min-h-11');
    expect(remove.className).toContain('min-w-11');
    fireEvent.click(remove);
    expect(onSelect).toHaveBeenCalled();
    expect(onRemove).toHaveBeenCalled();
  });

  it('renders a labelled field with its passed helper and its error state', () => {
    const { rerender } = render(
      <TextField label="Email address" helper="Minimum 8 characters" helperState="passed" />,
    );
    expect(screen.getByText('Email address')).toBeDefined();
    expect(screen.getByText(/Minimum 8 characters/)).toBeDefined();
    // #250: field shell on the class layer — h-11 the 44pt height,
    // rounded-md radius.md 12, bg-card, hairline border-input-border at
    // rest and border-destructive in error.
    const field = screen.getByLabelText('Email address');
    expect(field.className).toContain('h-11');
    expect(field.className).toContain('rounded-md');
    expect(field.className).toContain('bg-card');
    expect(field.className).toContain('border-input-border');
    rerender(<TextField label="Email address" error="Enter a valid email" />);
    expect(screen.getByText('Enter a valid email')).toBeDefined();
    expect(screen.getByLabelText('Email address').className).toContain('border-destructive');
  });

  it('puts the testID on the input, not on the box around it', () => {
    // #271, run 50562302719: the harness taps the centre of whatever carries the
    // testID. While that was the wrapper, the centre was the label, the tap
    // focused nothing, and no node with the id could ever report focused="true",
    // so two form fields read back empty on every run and every leg was red.
    // A device driver can only type into a node that is the input.
    const onChangeText = vi.fn();
    render(
      <TextField label="Name" testID="custom-exercise-name" onChangeText={onChangeText} />,
    );
    const field = screen.getByTestId('custom-exercise-name');
    expect(field.tagName).toBe('INPUT');
    fireEvent.change(field, { target: { value: 'Probe Cable Row' } });
    expect(onChangeText).toHaveBeenCalledWith('Probe Cable Row');
    // The box keeps a derived id, so a test that needs its geometry still can.
    expect(screen.getByTestId('custom-exercise-name-field').tagName).toBe('DIV');
  });

  it('puts the testID on the input, not on the box around it', () => {
    // #271, run 50562302719: the harness taps the centre of whatever carries the
    // testID. While that was the wrapper, the centre was the label, the tap
    // focused nothing, and no node with the id could ever report focused="true",
    // so two form fields read back empty on every run and every leg was red.
    // A device driver can only type into a node that is the input.
    const onChangeText = vi.fn();
    render(
      <TextField label="Name" testID="custom-exercise-name" onChangeText={onChangeText} />,
    );
    const field = screen.getByTestId('custom-exercise-name');
    expect(field.tagName).toBe('INPUT');
    fireEvent.change(field, { target: { value: 'Probe Cable Row' } });
    expect(onChangeText).toHaveBeenCalledWith('Probe Cable Row');
    // The box keeps a derived id, so a test that needs its geometry still can.
    expect(screen.getByTestId('custom-exercise-name-field').tagName).toBe('DIV');
  });

  it('renders the brand mark as the mockup rounded square, not a circle', () => {
    // The mark in Khaled's mockups is a squircle: the asset is cut with that
    // silhouette and this wrapper paints the same shape behind it. A circle
    // would be a different mark, so the geometry is pinned rather than left to
    // whoever next touches the radius.
    render(<BrandMark size={28} />);
    const mark = screen.getByLabelText('Avuny Workout');
    const style = JSON.parse(mark.dataset.style as string);
    expect(style.width).toBe(28);
    expect(style.height).toBe(28);
    expect(style.borderRadius).toBe(8); // round(28 * 0.28)
    expect(style.borderRadius).toBeLessThan(14); // 14 is size / 2, a circle
  });

  it('scales the brand mark radius with its size, keeping the squircle', () => {
    render(<BrandMark size={96} />);
    const style = JSON.parse(screen.getByLabelText('Avuny Workout').dataset.style as string);
    expect(style.borderRadius).toBe(27); // round(96 * 0.28)
    expect(style.borderRadius).toBeLessThan(48);
  });
});
