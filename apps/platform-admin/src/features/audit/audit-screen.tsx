import type { AuditEntry } from '@avuny/workout-contracts';
import { useAudit } from './use-audit';
import type { AuditAdminApi } from './api';

const ACTION_LABEL: Record<AuditEntry['action'], string> = {
  create: 'Created',
  update: 'Updated',
  delete: 'Deleted',
};

function when(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

/**
 * Audit panel (#27): who changed what in the admin app, newest first.
 * Read-only by construction; the trail is written by the server.
 */
export function AuditScreen({ api }: { api: AuditAdminApi }): React.JSX.Element {
  const { data, loading, error, forbidden, refresh } = useAudit(api);
  const entries = data?.entries ?? [];
  const dropped = data ? Math.max(0, data.total - entries.length) : 0;

  return (
    <section style={{ margin: 12 }}>
      <h2>Audit trail</h2>
      <button type="button" onClick={() => void refresh()} disabled={loading}>
        {loading ? 'Refreshing…' : 'Refresh'}
      </button>
      {error ? (
        <p role="alert" style={{ color: '#a11' }}>
          {forbidden
            ? 'Your admin account does not have the audit permission (audit:read).'
            : error}
        </p>
      ) : null}
      {!loading && !error && entries.length === 0 ? (
        <p>Nothing recorded yet. Changes to the catalog and the onboarding slides appear here.</p>
      ) : null}
      {entries.length > 0 ? (
        <>
          <p>
            Showing the newest {entries.length} of {data?.total ?? entries.length} recorded
            {dropped > 0
              ? `. ${dropped} older ${dropped === 1 ? 'entry has' : 'entries have'} dropped off (the server keeps the newest ${data?.limit}).`
              : '.'}
          </p>
          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>When</th>
                <th style={{ textAlign: 'left' }}>Action</th>
                <th style={{ textAlign: 'left' }}>Resource</th>
                <th style={{ textAlign: 'left' }}>Record</th>
                <th style={{ textAlign: 'left' }}>Route</th>
                <th style={{ textAlign: 'left' }}>Admin</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{when(entry.at)}</td>
                  <td>{ACTION_LABEL[entry.action]}</td>
                  <td>{entry.resource}</td>
                  <td>{entry.resourceId ? entry.resourceId.slice(0, 8) : 'none'}</td>
                  <td>
                    <code>{entry.path}</code>
                  </td>
                  <td>{entry.actorAdminId.slice(0, 8)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </section>
  );
}
