/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { forwardRef } from 'react';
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
      const { accessibilityRole, accessibilityLabel, testID, ...domRest } = rest as Record<string, unknown>;
      return (
        <Tag
          data-style={JSON.stringify(style)}
          data-testid={testID as string}
          data-role={accessibilityRole as string}
          aria-label={accessibilityLabel as string}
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
    // forwardRef so a box's ref reaches a real node: the component focuses the
    // input of the box that was pressed, and moves focus back on a backspace
    // into an empty box, and both are asserted through document.activeElement.
    TextInput: forwardRef<HTMLInputElement, AnyProps>(
      ({ style, accessibilityLabel, onChangeText, onFocus, onBlur, ...rest }, ref) => (
        <input
          ref={ref}
          aria-label={accessibilityLabel as string}
          data-style={JSON.stringify(style)}
          onChange={(event) =>
            (onChangeText as ((text: string) => void) | undefined)?.(event.target.value)
          }
          onFocus={onFocus as never}
          onBlur={onBlur as never}
          {...(rest as object)}
        />
      ),
    ),
    StyleSheet: { create: (styles: unknown) => styles },
    ActivityIndicator: () => <span data-testid="spinner" />,
    Pressable: ({
      onPress,
      children,
      style,
      disabled,
      accessibilityState,
      accessibilityRole,
      accessibilityLabel,
      testID,
    }: {
      onPress?: () => void;
      children?: unknown;
      style?: unknown;
      disabled?: boolean;
      accessibilityState?: unknown;
      accessibilityRole?: string;
      accessibilityLabel?: string;
      testID?: string;
    }) => (
      <button
        type="button"
        data-testid={testID}
        onClick={disabled ? undefined : onPress}
        data-style={JSON.stringify(typeof style === 'function' ? style({ pressed: false }) : style)}
        data-state={JSON.stringify(accessibilityState)}
        data-role={accessibilityRole}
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
    const primary = screen.getByTestId('primary');
    expect(primary.dataset.style).toContain('"height":48');
    expect(primary.dataset.style).toContain('"borderRadius":999');
    expect(screen.getByTestId('ghost').dataset.style).toContain('"height":48');
    expect(screen.getByTestId('outline').dataset.style).toContain('"height":40');
    expect(screen.getByTestId('destructive').dataset.style).toContain('"height":48');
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
    render(<OtpField value="730528" onChange={() => {}} />);
    expect(screen.getAllByLabelText(/Digit \d of 6/)).toHaveLength(6);
  });

  it('paints the box itself, so the platform cannot grey the focused one (140)', () => {
    // The defect: on Android the focused, empty box showed #DFE0DB where the
    // muted token is #F1F2ED, because the input's own native background drew
    // over the fill. Measured on the empty Verify captures at head 6c43567.
    render(<OtpField value="" onChange={() => {}} />);
    fireEvent.focus(screen.getByLabelText('Digit 1 of 6'));
    const input = screen.getByLabelText('Digit 1 of 6') as HTMLElement;
    const inputStyle = JSON.parse(input.dataset.style as string);
    const box = input.parentElement as HTMLElement;
    const boxStyle = JSON.parse(box.dataset.style as string);

    // The fill is the wrapper's, and the input contributes no background.
    expect(boxStyle.backgroundColor).toBeTruthy();
    expect(inputStyle.backgroundColor).toBe('transparent');
    // The native view is one point square, so whatever the platform draws on
    // it lands on a pixel nobody can see.
    expect(inputStyle.width).toBe(1);
    expect(inputStyle.height).toBe(1);
    // The native drawable is off as well: a style cannot remove it.
    expect(input.getAttribute('underlineColorAndroid')).toBe('transparent');
    // And the field is out of Android's autofill, whose highlight is drawn over
    // the box and is what the grey turned out to be.
    expect(input.getAttribute('importantForAutofill')).toBe('no');
    expect(input.getAttribute('autoComplete')).toBe('off');
    // The focused box is still the green ring, on the box.
    expect(boxStyle.borderWidth).toBe(1.5);
    expect(boxStyle.borderColor).toBeTruthy();
    // And the geometry the mockup draws has not moved.
    expect(boxStyle.width).toBe(48);
    expect(boxStyle.height).toBe(56);
  });

  it('paints the digit in the box, because the input is one point wide (140)', () => {
    // A one-point input cannot show a digit, and hiding it with opacity would
    // drop it out of the accessibility tree - which takes the field away from a
    // screen reader and from the capture harness that types into it. So the box
    // paints the digit and the input stays visible to the tree at one point.
    render(<OtpField value="4" onChange={() => {}} />);
    const digit = screen.getByTestId('otp-digit-1');
    expect(digit.textContent).toBe('4');
    expect(digit.dataset.style).toContain('"fontSize":24');
    const inputStyle = JSON.parse(
      (screen.getByLabelText('Digit 1 of 6') as HTMLElement).dataset.style as string,
    );
    expect(inputStyle.width).toBe(1);
    expect(inputStyle.opacity).toBeUndefined();
  });

  it('focuses a box from a press anywhere in it, not only on the one-point input (140)', () => {
    // The input is 1x1 so the platform's highlight has nowhere visible to land.
    // That only works if the box is still tappable across its whole 48x56, so
    // the press has to reach the input through the box.
    render(<OtpField value="" onChange={() => {}} />);
    const second = screen.getByLabelText('Digit 2 of 6');
    fireEvent.click(second.closest('button') as HTMLElement);
    expect(document.activeElement).toBe(second);
  });

  it('spreads a pasted code across the boxes instead of truncating it', () => {
    const onChange = vi.fn();
    const onComplete = vi.fn();
    render(<OtpField value="" onChange={onChange} onComplete={onComplete} />);
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '482915' } });
    expect(onChange).toHaveBeenCalledWith('482915');
    expect(onComplete).toHaveBeenCalledWith('482915');
  });

  it('does not call onComplete until every box is filled', () => {
    const onComplete = vi.fn();
    render(<OtpField value="48291" onChange={() => {}} onComplete={onComplete} />);
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '48291' } });
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('rings only the focused box and leaves the rest hairline', () => {
    render(<OtpField value="48" onChange={() => {}} />);
    fireEvent.focus(screen.getByLabelText('Digit 3 of 6'));
    // The border lives on the box the input sits in, not on the input: the
    // input is transparent so the platform cannot paint over our fill (140).
    const border = (label: string) =>
      JSON.parse((screen.getByLabelText(label).parentElement as HTMLElement).dataset.style as string)
        .borderWidth as number;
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

  it('gives the avatar chip two targets, select and remove', () => {
    const onSelect = vi.fn();
    const onRemove = vi.fn();
    render(<AvatarChip label="alex@avuny.fit" onSelect={onSelect} onRemove={onRemove} />);
    fireEvent.click(screen.getByLabelText('Use alex@avuny.fit'));
    fireEvent.click(screen.getByLabelText('Remove alex@avuny.fit'));
    expect(onSelect).toHaveBeenCalled();
    expect(onRemove).toHaveBeenCalled();
  });

  it('renders a labelled field with its passed helper and its error state', () => {
    const { rerender } = render(
      <TextField label="Email address" helper="Minimum 8 characters" helperState="passed" />,
    );
    expect(screen.getByText('Email address')).toBeDefined();
    expect(screen.getByText(/Minimum 8 characters/)).toBeDefined();
    rerender(<TextField label="Email address" error="Enter a valid email" />);
    expect(screen.getByText('Enter a valid email')).toBeDefined();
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
