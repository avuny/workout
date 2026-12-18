/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

vi.mock('react-native', () => {
  // The views read the themed Text from src/ui, which passes a style
  // array; a host 'span' cannot take it, so flatten the style the way
  // src/ui/primitives.test.tsx does.
  const flattenStyle = (style: unknown): Record<string, unknown> =>
    Array.isArray(style)
      ? Object.assign({}, ...style.map(flattenStyle))
      : ((style ?? {}) as Record<string, unknown>);
  const MockText = (props: { style?: unknown; children?: React.ReactNode }) => (
    <span style={flattenStyle(props.style)}>{props.children}</span>
  );
  return {
    View: 'div',
    Text: MockText,
    ScrollView: 'div',
    TextInput: (props: {
      placeholder?: string;
      value?: string;
      onChangeText?: (value: string) => void;
    }) => (
      <input
        placeholder={props.placeholder}
        value={props.value}
        onChange={(event) => props.onChangeText?.(event.target.value)}
      />
    ),
    Pressable: (props: {
      children?: React.ReactNode;
      disabled?: boolean;
      onPress?: () => void;
    }) => (
      <button disabled={props.disabled} onClick={props.onPress}>
        {props.children}
      </button>
    ),
    StyleSheet: { create: (styles: unknown) => styles },
  };
});

const { CustomExerciseFormView } = await import('./custom-exercise-form-view');

const copy = {
  title: 'New custom exercise',
  namePlaceholder: 'Name',
  equipment: 'Equipment',
  primaryMuscle: 'Primary muscle',
  secondaryMuscles: 'Secondary muscles',
  type: 'Type',
  save: 'Save',
  cancel: 'Cancel',
  enumLabels: {},
};

describe('CustomExerciseFormView (#12)', () => {
  it('keeps Save disabled until required fields are valid, then saves', () => {
    const onSave = vi.fn();
    render(
      <CustomExerciseFormView
        copy={copy}
        onSave={onSave}
        onCancel={() => {}}
      />,
    );
    const save = screen.getByRole('button', { name: 'Save' });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(save);
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText('Name'), {
      target: { value: 'Sled Push' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Other' })[0]);
    // Primary and secondary sections share muscle labels.
    fireEvent.click(screen.getAllByRole('button', { name: 'Quadriceps' })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: 'Glutes' })[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Weight distance' }));

    expect((save as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(save);
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Sled Push',
        equipment: 'other',
        primaryMuscle: 'quadriceps',
        secondaryMuscles: ['glutes'],
        exerciseType: 'weight-distance',
      }),
    );
  });
});
