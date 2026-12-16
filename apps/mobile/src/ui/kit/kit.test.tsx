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
    TextInput: ({ style, accessibilityLabel, ...rest }: AnyProps) => (
      <input
        aria-label={accessibilityLabel as string}
        data-style={JSON.stringify(style)}
        {...(rest as object)}
      />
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

  it('renders the brand mark', () => {
    render(<BrandMark size={28} />);
    expect(screen.getByLabelText('Avuny Workout')).toBeDefined();
  });
});
