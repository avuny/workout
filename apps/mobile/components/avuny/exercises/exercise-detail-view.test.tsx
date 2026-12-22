/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// No globals in this config, so testing-library's auto-cleanup does not run.
afterEach(cleanup);

/**
 * #11 gap: "placeholder offline" was a code read. The detail view takes the
 * cached file URI and must never wait on the network, so with no cached file it
 * has to show the placeholder copy and no image at all.
 */
vi.mock('react-native', () => {
  // The views read the themed Text from components/ui, which passes a style
  // array; a host 'span' cannot take it, so flatten the style the way
  // components/ui/primitives.test.tsx does.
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
    Pressable: 'button',
    StyleSheet: { create: (styles: unknown) => styles },
    // react-native's Image takes { uri }, so probe the prop rather than the DOM src.
    Image: (props: {
      source?: { uri?: string };
      accessibilityLabel?: string;
    }) => (
      <span
        data-testid="exercise-image"
        data-uri={props.source?.uri ?? ''}
        data-label={props.accessibilityLabel ?? ''}
      />
    ),
  };
});

const { ExerciseDetailView } = await import('./exercise-detail-view');

const COPY = {
  back: 'Back',
  equipment: 'Equipment',
  primaryMuscle: 'Primary muscle',
  secondaryMuscles: 'Secondary muscles',
  type: 'Type',
  noImage: 'No image saved on this device yet',
  custom: 'custom',
  enumLabels: {},
};

const EXERCISE = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Barbell Bench Press',
  equipment: 'barbell' as const,
  primaryMuscle: 'chest' as const,
  secondaryMuscles: ['triceps' as const],
  exerciseType: 'weight-reps' as const,
  assetUrl: null,
  isCustom: false,
  ownerUserId: null,
  createdAt: '2026-12-14T09:00:00.000Z',
  updatedAt: '2026-12-14T09:00:00.000Z',
  deletedAt: null,
  catalogVersion: 3,
};

describe('exercise detail view offline (#11)', () => {
  it('shows the placeholder and no image when nothing is cached locally', () => {
    render(
      <ExerciseDetailView
        copy={COPY}
        exercise={EXERCISE}
        imageUri={null}
        onBack={() => undefined}
      />,
    );
    expect(screen.getByText(COPY.noImage)).toBeTruthy();
    expect(screen.queryByTestId('exercise-image')).toBeNull();
  });

  it('shows the cached file when there is one, and never the placeholder as well', () => {
    render(
      <ExerciseDetailView
        copy={COPY}
        exercise={EXERCISE}
        imageUri="file:///cache/exercises/bench.png"
        onBack={() => undefined}
      />,
    );
    expect(screen.getByTestId('exercise-image').getAttribute('data-uri')).toBe(
      'file:///cache/exercises/bench.png',
    );
    expect(screen.queryByText(COPY.noImage)).toBeNull();
  });

  it('renders the exercise facts a user opens it for, and marks a custom row', () => {
    const { container } = render(
      <ExerciseDetailView
        copy={COPY}
        exercise={{ ...EXERCISE, isCustom: true }}
        imageUri={null}
        onBack={() => undefined}
      />,
    );
    const text = container.textContent ?? '';
    expect(text).toContain('Barbell Bench Press (custom)');
    expect(text).toContain(COPY.equipment);
    expect(text).toContain(COPY.primaryMuscle);
    expect(text).toContain(COPY.secondaryMuscles);
    expect(text).toContain(COPY.type);
  });
});
