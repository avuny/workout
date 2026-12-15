/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminPlansResponse, Plan } from '@avuny/workout-contracts';
import { PlansAdminError, type PlansAdminApi } from './api';
import { PlansScreen } from './plans-screen';

/**
 * #27 plans/limits: drives the real screen against a fake adapter — the
 * seeded plans and config version render, a limit edit reaches the adapter
 * (blank stays unlimited/null), a create re-reads the list, deactivation
 * asks first, and an adapter error surfaces instead of vanishing.
 */
afterEach(cleanup);

function plan(overrides: Partial<Plan> = {}): Plan {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    createdAt: '2026-12-15T00:00:00.000Z',
    updatedAt: '2026-12-15T00:00:00.000Z',
    deletedAt: null,
    slug: 'free',
    name: 'Free',
    description: null,
    isDefault: true,
    isActive: true,
    sortOrder: 0,
    features: [],
    limits: { 'max-templates': 3, 'max-exercises-per-workout': 10, 'max-custom-exercises': 5 },
    ...overrides,
  };
}

function pro(): Plan {
  return plan({
    id: '00000000-0000-4000-8000-000000000002',
    slug: 'pro',
    name: 'Pro',
    isDefault: false,
    sortOrder: 1,
    features: ['sync', 'charts', 'ai-plan'],
    limits: { 'max-templates': null, 'max-exercises-per-workout': null, 'max-custom-exercises': null },
  });
}

function fakeApi(initial: Plan[] = [plan(), pro()]) {
  const rows = [...initial];
  let version = 1;
  const api: PlansAdminApi = {
    async list(): Promise<AdminPlansResponse> {
      return { plans: rows, version };
    },
    async create(input) {
      const created = plan({
        ...input,
        id: '00000000-0000-4000-8000-000000000003',
        isActive: true,
      });
      rows.push(created);
      version += 1;
      return created;
    },
    async update(id, input) {
      const index = rows.findIndex((row) => row.id === id);
      const updated = { ...rows[index]!, ...input };
      rows[index] = updated;
      version += 1;
      return updated;
    },
    async remove(id) {
      const index = rows.findIndex((row) => row.id === id);
      const removed = { ...rows[index]!, isActive: false, deletedAt: '2026-12-15T01:00:00.000Z' };
      rows[index] = removed;
      version += 1;
      return removed;
    },
  };
  return api;
}

describe('plans admin screen (#27)', () => {
  it('renders the seeded plans, the default marker and the config version', async () => {
    render(<PlansScreen api={fakeApi()} />);
    expect(await screen.findByDisplayValue('Free')).toBeTruthy();
    expect(screen.getByText(/default \(guests get this plan\)/)).toBeTruthy();
    expect(screen.getByText(/config version 1/)).toBeTruthy();
    // Unlimited renders blank, never as 0 or a magic number.
    const proTemplates = screen.getByLabelText('pro limit max-templates') as HTMLInputElement;
    expect(proTemplates.value).toBe('');
  });

  it('saves a limit edit and shows the bumped version', async () => {
    const api = fakeApi();
    const update = vi.spyOn(api, 'update');
    render(<PlansScreen api={api} />);
    const limit = await screen.findByLabelText('free limit max-templates');

    fireEvent.change(limit, { target: { value: '4' } });
    fireEvent.click(screen.getByText('Save free'));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        '00000000-0000-4000-8000-000000000001',
        expect.objectContaining({
          limits: { 'max-templates': 4, 'max-exercises-per-workout': 10, 'max-custom-exercises': 5 },
        }),
      ),
    );
    expect(await screen.findByText(/config version 2/)).toBeTruthy();
  });

  it('creates a plan through the adapter and shows it in the list', async () => {
    const api = fakeApi();
    render(<PlansScreen api={api} />);
    await screen.findByDisplayValue('Free');

    fireEvent.change(screen.getByLabelText('new plan slug'), { target: { value: 'team' } });
    fireEvent.change(screen.getByLabelText('new plan name'), { target: { value: 'Team' } });
    fireEvent.click(screen.getByText('Add plan'));

    expect(await screen.findByDisplayValue('Team')).toBeTruthy();
    expect(screen.getByText(/config version 2/)).toBeTruthy();
  });

  it('asks before deactivating, and offers no deactivate for the default', async () => {
    const api = fakeApi();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<PlansScreen api={api} />);
    await screen.findByDisplayValue('Free');

    expect(screen.queryByText('Deactivate free')).toBeNull();
    fireEvent.click(screen.getByText('Deactivate pro'));
    expect(confirm).toHaveBeenCalled();
    expect(confirm.mock.calls[0]![0]).toContain('user data is untouched');
    confirm.mockRestore();
  });

  it('shows an adapter error instead of silently dropping it', async () => {
    const api = fakeApi();
    api.list = async () => {
      throw new PlansAdminError('FORBIDDEN', 'You do not have permission to do that.');
    };
    render(<PlansScreen api={api} />);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('You do not have permission');
  });
});
