/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Entitlements } from '@avuny/workout-contracts';
import { createSeedExerciseRepository } from '../lib/repository';
import type { LocalExercise } from '../types';

/**
 * #15 slice 3 screen gate (agent-011 review of PR #58): mounting the
 * real exercises screen with an injected repository and
 * entitlements proves the `max-custom-exercises` gate where the
 * user meets it — at cap, saving a new custom exercise shows the
 * upgrade prompt, the form stays open, and nothing is written;
 * the existing custom exercise stays listed. react-native
 * primitives map to host elements, as in the auth screen tests.
 */
vi.mock('react-native', () => ({
  View: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children?: React.ReactNode }) => (
    <span>{children}</span>
  ),
  ScrollView: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
  Image: () => null,
  FlatList: ({
    data,
    keyExtractor,
    renderItem,
  }: {
    data: readonly unknown[];
    keyExtractor: (item: never) => string;
    renderItem: (info: { item: never }) => React.ReactNode;
  }) => (
    <div>
      {data.map((item) => (
        <div key={keyExtractor(item as never)}>
          {renderItem({ item: item as never })}
        </div>
      ))}
    </div>
  ),
  TextInput: (props: {
    accessibilityLabel?: string;
    placeholder?: string;
    value?: string;
    onChangeText?: (value: string) => void;
  }) => (
    <input
      aria-label={props.accessibilityLabel}
      placeholder={props.placeholder}
      value={props.value ?? ''}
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
}));
vi.mock('../../auth', () => ({
  loadLocalSession: vi.fn(async () => null),
}));
vi.mock('../lib/local-repository', () => ({
  getLocalExerciseRepository: vi.fn(),
}));
vi.mock('../api/catalog-sync', () => ({
  syncExerciseCatalog: vi.fn(async () => ({ status: 'offline', version: 0 })),
}));
vi.mock('../../../entitlements/local', () => ({
  getLocalEntitlementStore: vi.fn(),
  loadEffectiveEntitlements: vi.fn(),
  refreshEntitlementsOnLaunch: vi.fn(),
}));

const { default: ExercisesScreen } = await import('./exercises-screen');

afterEach(cleanup);

const T0 = '2026-12-15T12:00:00.000Z';

const existingCustom: LocalExercise = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'My Curl',
  equipment: 'dumbbell',
  primaryMuscle: 'biceps',
  secondaryMuscles: [],
  exerciseType: 'weight-reps',
  assetUrl: null,
  isCustom: true,
  ownerUserId: null,
  catalogVersion: 0,
  createdAt: T0,
  updatedAt: T0,
  deletedAt: null,
};

const entitlements: Entitlements = {
  plan: 'free',
  planId: null,
  features: [],
  limits: {
    'max-templates': 3,
    'max-exercises-per-workout': 10,
    'max-custom-exercises': 1,
  },
  expiresAt: null,
  version: 1,
  issuedAt: T0,
  source: 'default',
};

describe('exercises screen entitlement gate (#15 slice 3)', () => {
  it('at the max-custom-exercises cap, saving shows the upgrade prompt and writes nothing', async () => {
    const repo = createSeedExerciseRepository([existingCustom]);
    const createCustom = vi.fn(repo.createCustom);
    render(
      <ExercisesScreen
        repository={{ ...repo, createCustom }}
        ownerUserId={null}
        entitlements={entitlements}
      />,
    );
    // The existing custom exercise stays listed at the cap.
    expect(await screen.findByText('My Curl (Custom)')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'New custom exercise' }),
    );
    fireEvent.change(screen.getByPlaceholderText('Name'), {
      target: { value: 'Sled Push' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Other' })[0]);
    // Primary and secondary sections share muscle labels.
    fireEvent.click(screen.getAllByRole('button', { name: 'Quadriceps' })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: 'Glutes' })[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Weight distance' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText(
        'Custom exercise limit reached. Your plan allows 1 custom ' +
          'exercises. Upgrade to create more. Your existing custom ' +
          'exercises stay available.',
      ),
    ).toBeTruthy();
    expect(createCustom).not.toHaveBeenCalled();
    // The form stays open with the prompt in context.
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
    expect(await repo.list(null)).toHaveLength(1);
  });

  it('a save that fails says so and keeps the form open instead of dropping the rejection (#225)', async () => {
    const repo = createSeedExerciseRepository([]);
    const createCustom = vi.fn(async () => {
      throw new Error('crypto.randomUUID is not a function');
    });
    render(
      <ExercisesScreen
        repository={{ ...repo, createCustom }}
        ownerUserId={null}
        entitlements={null}
      />,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'New custom exercise' }),
    );
    fireEvent.change(screen.getByPlaceholderText('Name'), {
      target: { value: 'Sled Push' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Other' })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: 'Quadriceps' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Weight distance' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    // Before #225 this assertion could not pass: `void onCreateCustom(input)`
    // dropped the rejection, so the form re-rendered identically to a press
    // that had not happened and nothing on screen changed.
    expect(
      await screen.findByText('Exercise could not be saved on this device.'),
    ).toBeTruthy();
    expect(createCustom).toHaveBeenCalledTimes(1);
    // The work stays on screen: the form is still open with its fields filled.
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
    expect(screen.getByPlaceholderText('Name')).toBeTruthy();
  });
});
