/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminCatalogExercisesResponse, CatalogExercise } from '@avuny/workout-contracts';
import { CatalogAdminError, type CatalogAdminApi } from './api';
import { CatalogScreen } from './catalog-screen';

/**
 * #11 gap: the catalog admin screen had no run behind it, so "admin creates and
 * edits global exercises" was a code read. This drives the real screen against a
 * fake adapter: the list and version render, a create reaches the adapter and the
 * screen re-reads the list, and an adapter error surfaces instead of vanishing.
 */
afterEach(cleanup);

function exercise(overrides: Partial<CatalogExercise> = {}): CatalogExercise {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Barbell Bench Press',
    equipment: 'barbell',
    primaryMuscle: 'chest',
    secondaryMuscles: [],
    exerciseType: 'weight-reps',
    assetUrl: null,
    isCustom: false,
    ownerUserId: null,
    createdAt: '2026-12-14T09:00:00.000Z',
    updatedAt: '2026-12-14T09:00:00.000Z',
    deletedAt: null,
    catalogVersion: 3,
    ...overrides,
  };
}

function fakeApi(initial: CatalogExercise[] = [exercise()]) {
  const rows = [...initial];
  let version = 3;
  const api: CatalogAdminApi & { created: string[] } = {
    created: [],
    async list(): Promise<AdminCatalogExercisesResponse> {
      return { exercises: rows, version };
    },
    async create(input) {
      const created = exercise({ ...input, id: '22222222-2222-4222-8222-222222222222', catalogVersion: ++version });
      rows.push(created);
      api.created.push(created.name);
      return created;
    },
    async update(id, input) {
      const index = rows.findIndex((row) => row.id === id);
      const updated = { ...rows[index]!, ...input, catalogVersion: ++version };
      rows[index] = updated;
      return updated;
    },
    async remove(id) {
      const index = rows.findIndex((row) => row.id === id);
      const [removed] = rows.splice(index, 1);
      version += 1;
      return removed!;
    },
  };
  return api;
}

describe('catalog admin screen (#11)', () => {
  it('renders the catalog and the version phones will delta from', async () => {
    render(<CatalogScreen api={fakeApi()} />);
    expect(await screen.findByDisplayValue('Barbell Bench Press')).toBeTruthy();
    expect(screen.getByText(/catalog version 3/)).toBeTruthy();
  });

  it('creates an exercise through the adapter and shows the bumped version', async () => {
    const api = fakeApi();
    render(<CatalogScreen api={api} />);
    await screen.findByDisplayValue('Barbell Bench Press');

    const nameInput = screen.getByPlaceholderText('Barbell Bench Press') as HTMLInputElement;
    fireEvent.input(nameInput, { target: { value: 'Front Squat' } });
    const form = screen.getByText('New exercise').closest('form')!;
    fireEvent.click(within(form).getByText('Add exercise'));

    await waitFor(() => expect(api.created).toEqual(['Front Squat']));
    expect(await screen.findByDisplayValue('Front Squat')).toBeTruthy();
    expect(screen.getByText(/catalog version 4/)).toBeTruthy();
  });

  it('saves an edit to an existing row and shows the new value', async () => {
    const api = fakeApi();
    const update = vi.spyOn(api, 'update');
    render(<CatalogScreen api={api} />);
    const nameInput = await screen.findByDisplayValue('Barbell Bench Press');

    fireEvent.change(nameInput, { target: { value: 'Barbell Bench Press (flat)' } });
    fireEvent.click(screen.getByText('Save'));

    await waitFor(() => expect(update).toHaveBeenCalledWith(
      '11111111-1111-4111-8111-111111111111',
      expect.objectContaining({ name: 'Barbell Bench Press (flat)' }),
    ));
    expect(await screen.findByDisplayValue('Barbell Bench Press (flat)')).toBeTruthy();
  });

  it('shows an adapter error instead of silently dropping it', async () => {
    const api = fakeApi();
    api.list = async () => {
      throw new CatalogAdminError('UNAUTHORIZED', 'Your admin session expired. Sign in again.');
    };
    render(<CatalogScreen api={api} />);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Your admin session expired');
  });

  it('asks before deleting, and says custom exercises are untouched', async () => {
    const api = fakeApi();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<CatalogScreen api={api} />);
    await screen.findByDisplayValue('Barbell Bench Press');

    fireEvent.click(screen.getByText('Delete'));
    expect(confirm).toHaveBeenCalled();
    expect(confirm.mock.calls[0]![0]).toContain('custom exercises are untouched');
    confirm.mockRestore();
  });
});
