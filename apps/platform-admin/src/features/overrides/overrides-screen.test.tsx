/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  AdminOverridesResponse,
  AdminPlansResponse,
  EntitlementOverride,
  Entitlements,
  Plan,
} from '@avuny/workout-contracts';
import type { PlansAdminApi } from '../plans/api';
import { OverridesAdminError, type OverridesAdminApi } from './api';
import { OverridesScreen } from './overrides-screen';

/**
 * #15 slice 5: drives the real screen against fake adapters — grants and
 * config version render, a create sends plan + limit overrides (blank =
 * unchanged, "unlimited" = null) and re-reads, preview shows the server
 * resolution, revoke asks first, an empty grant cannot be submitted, and
 * an adapter error surfaces instead of vanishing.
 */
afterEach(cleanup);

const USER_ID = '00000000-0000-4000-8000-0000000000aa';
const PRO_ID = '00000000-0000-4000-8000-000000000002';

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

function grant(overrides: Partial<EntitlementOverride> = {}): EntitlementOverride {
  return {
    id: '00000000-0000-4000-8000-000000000010',
    createdAt: '2026-12-15T00:00:00.000Z',
    updatedAt: '2026-12-15T00:00:00.000Z',
    deletedAt: null,
    userId: USER_ID,
    planId: PRO_ID,
    limitOverrides: { 'max-templates': null },
    expiresAt: '2027-01-15T00:00:00.000Z',
    revokedAt: null,
    ...overrides,
  };
}

function fakeApis(initial: EntitlementOverride[] = [grant()]) {
  const rows = [...initial];
  let version = 2;
  const api: OverridesAdminApi = {
    async list(userId?: string): Promise<AdminOverridesResponse> {
      return {
        overrides: userId ? rows.filter((row) => row.userId === userId) : rows,
        version,
      };
    },
    async create(input) {
      const created = grant({ ...input, id: '00000000-0000-4000-8000-000000000011' });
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
      const removed = { ...rows[index]!, revokedAt: '2026-12-15T01:00:00.000Z' };
      rows[index] = removed;
      version += 1;
      return removed;
    },
    async preview(_userId: string): Promise<Entitlements> {
      return {
        plan: 'pro',
        planId: PRO_ID,
        features: ['sync'],
        limits: {
          'max-templates': null,
          'max-exercises-per-workout': 10,
          'max-custom-exercises': 5,
        },
        expiresAt: '2027-01-15T00:00:00.000Z',
        version,
        issuedAt: '2026-12-15T00:00:00.000Z',
        source: 'override',
      };
    },
  };
  const plansApi: PlansAdminApi = {
    async list(): Promise<AdminPlansResponse> {
      return {
        plans: [
          plan(),
          plan({ id: PRO_ID, slug: 'pro', name: 'Pro', isDefault: false, sortOrder: 1 }),
          plan({
            id: '00000000-0000-4000-8000-000000000003',
            slug: 'old',
            name: 'Old',
            isDefault: false,
            isActive: false,
            sortOrder: 2,
          }),
        ],
        version: 1,
      };
    },
    async create() {
      throw new Error('not used');
    },
    async update() {
      throw new Error('not used');
    },
    async remove() {
      throw new Error('not used');
    },
  };
  return { api, plansApi, rows };
}

describe('overrides screen (#15 slice 5)', () => {
  it('renders grants, version and only active plans in the picker', async () => {
    const { api, plansApi } = fakeApis();
    render(<OverridesScreen api={api} plansApi={plansApi} />);
    expect(await screen.findByText(/1 grants · config version 2/)).toBeTruthy();
    expect(screen.getByText(new RegExp(`user ${USER_ID}`))).toBeTruthy();
    expect(screen.getByText(/active until 2027-01-15/)).toBeTruthy();
    const picker = screen.getByLabelText('new override plan') as HTMLSelectElement;
    expect([...picker.options].map((option) => option.text)).toEqual([
      'No plan — limit overrides only',
      'Free (free)',
      'Pro (pro)',
    ]);
  });

  it('creates a grant with plan + unlimited/number limit overrides and re-reads', async () => {
    const { api, plansApi, rows } = fakeApis([]);
    render(<OverridesScreen api={api} plansApi={plansApi} />);
    expect(await screen.findByText(/No overrides yet/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('new override user id'), {
      target: { value: USER_ID },
    });
    fireEvent.change(screen.getByLabelText('new override plan'), { target: { value: PRO_ID } });
    fireEvent.change(screen.getByLabelText('new override limit max-templates'), {
      target: { value: 'unlimited' },
    });
    fireEvent.change(screen.getByLabelText('new override limit max-custom-exercises'), {
      target: { value: '20' },
    });
    fireEvent.change(screen.getByLabelText('new override expiry'), {
      target: { value: '2027-06-01T00:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Grant override' }));
    await waitFor(() => expect(rows).toHaveLength(1));
    expect(rows[0]).toMatchObject({
      userId: USER_ID,
      planId: PRO_ID,
      limitOverrides: { 'max-templates': null, 'max-custom-exercises': 20 },
    });
    expect(await screen.findByText(/1 grants · config version 3/)).toBeTruthy();
  });

  it('blocks an empty grant and a past expiry', async () => {
    const { api, plansApi } = fakeApis([]);
    render(<OverridesScreen api={api} plansApi={plansApi} />);
    await screen.findByText(/No overrides yet/);
    fireEvent.change(screen.getByLabelText('new override user id'), {
      target: { value: USER_ID },
    });
    fireEvent.change(screen.getByLabelText('new override expiry'), {
      target: { value: '2027-06-01T00:00' },
    });
    expect(
      (screen.getByRole('button', { name: 'Grant override' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.change(screen.getByLabelText('new override limit max-templates'), {
      target: { value: '9' },
    });
    fireEvent.change(screen.getByLabelText('new override expiry'), {
      target: { value: '2020-01-01T00:00' },
    });
    expect(
      (screen.getByRole('button', { name: 'Grant override' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('previews effective entitlements and revokes only after confirm', async () => {
    const { api, plansApi, rows } = fakeApis();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<OverridesScreen api={api} plansApi={plansApi} />);
    await screen.findByText(/1 grants/);
    fireEvent.click(screen.getByRole('button', { name: 'Preview effective entitlements' }));
    expect(await screen.findByText(new RegExp(`Effective entitlements for ${USER_ID}`))).toBeTruthy();
    expect(screen.getByText(/max-templates: unlimited/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke override' }));
    expect(confirm).toHaveBeenCalled();
    expect(rows[0]!.revokedAt).toBeNull();
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Revoke override' }));
    await waitFor(() => expect(rows[0]!.revokedAt).not.toBeNull());
    expect(await screen.findByText(/revoked 2026-12-15/)).toBeTruthy();
    confirm.mockRestore();
  });

  it('surfaces an adapter error instead of vanishing', async () => {
    const { plansApi } = fakeApis();
    const api: OverridesAdminApi = {
      async list() {
        throw new OverridesAdminError('FORBIDDEN', 'You need the users:override permission.');
      },
      async create() {
        throw new Error('not used');
      },
      async update() {
        throw new Error('not used');
      },
      async remove() {
        throw new Error('not used');
      },
      async preview() {
        throw new Error('not used');
      },
    };
    render(<OverridesScreen api={api} plansApi={plansApi} />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText(/users:override/)).toBeTruthy();
  });
});
