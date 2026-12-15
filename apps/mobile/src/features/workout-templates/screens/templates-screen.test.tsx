/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInMemoryWorkoutTemplateRepository } from '../lib/repository';
import type { WorkoutTemplate } from '../types';

/**
 * #15 slice 3 screen gate (agent-011 review of PR #58): mounting the
 * real templates screen with an injected repository and limits
 * proves the `max-templates` gate where the user meets it — at cap
 * the Create action is replaced by the localised upgrade copy
 * (existing templates stay listed), and below cap Create fires.
 * react-native primitives map to host elements, as in the auth
 * screen tests.
 */
vi.mock('react-native', () => ({
  View: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children?: React.ReactNode }) => (
    <span>{children}</span>
  ),
  ScrollView: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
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
vi.mock('../../workouts', () => ({
  getLocalWorkoutRepository: vi.fn(),
}));
vi.mock('../lib/local-repository', () => ({
  getLocalWorkoutTemplateRepository: vi.fn(),
}));
vi.mock('../../../entitlements/local', () => ({
  getLocalEntitlementStore: vi.fn(),
  loadEffectiveEntitlements: vi.fn(),
  refreshEntitlementsOnLaunch: vi.fn(),
}));

const { default: WorkoutTemplatesScreen } = await import('./templates-screen');

afterEach(cleanup);

const T0 = '2026-12-15T12:00:00.000Z';

function template(id: string, title: string): WorkoutTemplate {
  return {
    id,
    ownerUserId: null,
    isExample: false,
    title,
    notes: null,
    exercises: [],
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
  };
}

const push = template('11111111-1111-4111-8111-111111111111', 'Push day');
const pull = template('22222222-2222-4222-8222-222222222222', 'Pull day');

describe('templates screen entitlement gate (#15 slice 3)', () => {
  it('at the max-templates cap, Create is replaced by upgrade copy', async () => {
    const onCreate = vi.fn();
    render(
      <WorkoutTemplatesScreen
        repository={createInMemoryWorkoutTemplateRepository([push, pull])}
        ownerUserId={null}
        exerciseNamesById={{}}
        limits={{ 'max-templates': 2 }}
        locale="en"
        onCreate={onCreate}
      />,
    );
    // Existing templates stay listed and usable at/over the cap.
    expect(await screen.findByText('Push day')).toBeTruthy();
    expect(screen.getByText('Pull day')).toBeTruthy();
    expect(
      screen.getByText(
        'Template limit reached. Upgrade to create more templates.',
      ),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Create template' }),
    ).toBeNull();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('below the cap, Create fires', async () => {
    const onCreate = vi.fn();
    render(
      <WorkoutTemplatesScreen
        repository={createInMemoryWorkoutTemplateRepository([push])}
        ownerUserId={null}
        exerciseNamesById={{}}
        limits={{ 'max-templates': 2 }}
        locale="en"
        onCreate={onCreate}
      />,
    );
    expect(await screen.findByText('Push day')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Create template' }));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });
});
