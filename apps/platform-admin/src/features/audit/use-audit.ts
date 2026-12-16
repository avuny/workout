import { useCallback, useEffect, useState } from 'react';
import type { AdminAuditResponse } from '@avuny/workout-contracts';
import { AuditAdminError, type AuditAdminApi } from './api';

export interface AuditController {
  data: AdminAuditResponse | null;
  loading: boolean;
  error: string | null;
  /** True when the server refused for lack of `audit:read`, not for a fault. */
  forbidden: boolean;
  refresh: () => Promise<void>;
}

function messageOf(error: unknown): string {
  if (error instanceof AuditAdminError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Try again.';
}

/**
 * Audit panel state, kept out of the screen. The endpoint returns the newest
 * `limit` entries and `total` recorded, so the screen can say how much older
 * history sits beyond the window rather than implying it shows everything.
 */
export function useAudit(api: AuditAdminApi): AuditController {
  const [data, setData] = useState<AdminAuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.list();
      setData({ ...result, entries: [...result.entries] });
      setError(null);
      setForbidden(false);
    } catch (cause) {
      setError(messageOf(cause));
      setForbidden(cause instanceof AuditAdminError && cause.status === 403);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, loading, error, forbidden, refresh };
}
