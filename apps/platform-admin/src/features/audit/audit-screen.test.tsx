/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { AdminAuditResponse, AuditEntry } from '@avuny/workout-contracts';
import { AuditAdminError, type AuditAdminApi } from './api';
import { AuditScreen } from './audit-screen';

/**
 * #27 audit panel. Drives the real screen against a fake adapter: entries render
 * newest-first with the record each one touched, the window line appears when
 * older entries sit beyond it, a 403 is named as a missing permission
 * rather than as a fault, and an empty trail says so.
 */
afterEach(cleanup);

const ADMIN = 'aaaaaaaa-1111-4111-8111-111111111111';
const RECORD = 'bbbbbbbb-2222-4222-8222-222222222222';

function entry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: 'eeeeeeee-1111-4111-8111-111111111111',
    at: '2026-12-15T10:30:00.000Z',
    actorAdminId: ADMIN,
    action: 'update',
    method: 'PATCH',
    path: '/admin/catalog/exercises/:id',
    resource: 'catalog',
    resourceId: RECORD,
    ...overrides,
  };
}

function fakeApi(response: AdminAuditResponse | (() => Promise<AdminAuditResponse>)): AuditAdminApi {
  return { list: typeof response === 'function' ? response : async () => response };
}

describe('audit panel (#27)', () => {
  it('renders entries newest-first with the record each one touched', async () => {
    const api = fakeApi({
      entries: [
        entry({ id: 'e2', action: 'delete', method: 'DELETE', at: '2026-12-15T11:00:00.000Z' }),
        entry({ id: 'e1', action: 'create', method: 'POST', at: '2026-12-15T10:00:00.000Z', resourceId: null }),
      ],
      total: 2,
      limit: 200,
    });
    render(<AuditScreen api={api} />);

    expect(await screen.findByText('Audit trail')).toBeTruthy();
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(3)); // header + 2
    const rows = screen.getAllByRole('row').slice(1);
    // The adapter's order is kept as given: the server sorts, the screen does not re-sort.
    expect(rows[0]?.textContent).toContain('Deleted');
    expect(rows[1]?.textContent).toContain('Created');
    // The record id is what makes a delete traceable; it has to be on the row.
    expect(rows[0]?.textContent).toContain(RECORD.slice(0, 8));
    // A route with no :id carries no record, so the cell says so rather than inventing one.
    expect(rows[1]?.textContent).toContain('none');
    expect(screen.getByText(/Showing the newest 2 of 2 recorded/)).toBeTruthy();
  });

  it('says how many older entries sit beyond the window', async () => {
    const api = fakeApi({ entries: [entry({ id: 'e2' }), entry({ id: 'e1' })], total: 5, limit: 2 });
    render(<AuditScreen api={api} />);
    expect(await screen.findByText(/3 older entries are recorded beyond this window/)).toBeTruthy();
    expect(screen.getByText(/newest 2 are shown/)).toBeTruthy();
  });

  it('names a 403 as a missing permission, not a fault', async () => {
    const api = fakeApi(async () => {
      throw new AuditAdminError('FORBIDDEN', 'You do not have permission to do that.', 403);
    });
    render(<AuditScreen api={api} />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText(/does not have the audit permission/)).toBeTruthy();
  });

  it('shows a server error as itself, and re-reads on demand', async () => {
    let calls = 0;
    const api = fakeApi(async () => {
      calls += 1;
      if (calls === 1) throw new Error('Network down.');
      return { entries: [entry()], total: 1, limit: 200 };
    });
    render(<AuditScreen api={api} />);
    expect(await screen.findByText('Network down.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2));
    expect(screen.queryByText('Network down.')).toBeNull();
  });

  it('says so when nothing has been recorded', async () => {
    render(<AuditScreen api={fakeApi({ entries: [], total: 0, limit: 200 })} />);
    expect(await screen.findByText(/Nothing recorded yet/)).toBeTruthy();
  });
});
