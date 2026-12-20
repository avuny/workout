/**
 * @vitest-environment jsdom
 */
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The primitive's contract, in the two directions that matter (#240).
 *
 * A field over a store must not let a round trip overwrite a keystroke in
 * flight, and it must still reconcile from the store when the user is done.
 * Both halves are asserted, because a field that only holds its draft would
 * never show a value that changed elsewhere - a different defect wearing the
 * same fix.
 */
vi.mock('react-native', () => ({
  TextInput: (props: {
    testID?: string;
    value?: string;
    onChangeText?: (text: string) => void;
    onBlur?: () => void;
    className?: string;
  }) => (
    <input
      data-testid={props.testID}
      data-classname={props.className}
      value={props.value ?? ''}
      onChange={(event) => props.onChangeText?.(event.target.value)}
      onBlur={() => props.onBlur?.()}
    />
  ),
}));

const { StoreField } = await import('./store-field');

afterEach(cleanup);

/** A store whose value the test moves, standing in for a write landing. */
function Harness({ initial, next }: { initial: string; next: string }) {
  const [value, setValue] = useState(initial);
  return (
    <div>
      <StoreField testID="field" value={value} onChangeText={() => undefined} />
      <button type="button" onClick={() => setValue(next)}>
        store moves
      </button>
    </div>
  );
}

describe('StoreField', () => {
  it('keeps a keystroke when the store answers with an older value', () => {
    render(<Harness initial="60" next="60" />);
    const field = screen.getByTestId('field');

    fireEvent.change(field, { target: { value: '8' } });
    // The write lands and the store's detail arrives still holding 60: without
    // the draft this render would paint 60 and the 8 would vanish.
    fireEvent.click(screen.getByText('store moves'));

    expect((field as HTMLInputElement).value).toBe('8');
  });

  it('reconciles from the store on blur', () => {
    render(<Harness initial="60" next="60" />);
    const field = screen.getByTestId('field');

    fireEvent.change(field, { target: { value: '8' } });
    fireEvent.click(screen.getByText('store moves'));
    expect((field as HTMLInputElement).value).toBe('8');

    fireEvent.blur(field);
    expect((field as HTMLInputElement).value).toBe('60');
  });

  it('follows the store while nothing has been typed', () => {
    render(<Harness initial="60" next="65" />);
    const field = screen.getByTestId('field');

    fireEvent.click(screen.getByText('store moves'));

    expect((field as HTMLInputElement).value).toBe('65');
  });

  it('carries the class layer rather than an inline colour', () => {
    render(<Harness initial="60" next="60" />);
    expect(screen.getByTestId('field').getAttribute('data-classname')).toBe(
      'text-foreground',
    );
  });
});

/**
 * #271, through the store-backed field: the testID belongs on the INPUT.
 *
 * `TextField` renders `StoreField`, and the harness taps the centre of whatever
 * carries the id. StoreField spreads the remaining TextInputProps, so the id
 * reaches the input - and this is the test that keeps it that way, because the
 * day it starts destructuring `testID` to put it on a wrapper, every driven form
 * goes back to tapping a label.
 */
describe('the id reaches the input through the store-backed field (#271)', () => {
  it('puts a testID on the input element', () => {
    render(
      <StoreField
        testID="workout-set-0-0-weightKg"
        value=""
        onChangeText={() => undefined}
      />,
    );
    const field = screen.getByTestId('workout-set-0-0-weightKg');
    expect(field.tagName).toBe('INPUT');
  });
});
