import { useCallback, useEffect, useState } from 'react';
import type { CreatePlanRequest, Plan, UpdatePlanRequest } from '@avuny/workout-contracts';
import { PlansAdminError, type PlansAdminApi } from './api';

export interface PlansController {
  plans: Plan[];
  version: number;
  loading: boolean;
  busy: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  create: (input: CreatePlanRequest) => Promise<void>;
  update: (id: string, input: UpdatePlanRequest) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

function messageOf(error: unknown): string {
  if (error instanceof PlansAdminError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Try again.';
}

/**
 * Plans admin state, kept out of the screen. Every mutation re-reads the
 * list, so the screen shows what the server holds (and the config version
 * the write bumped to), never an optimistic guess.
 */
export function usePlans(api: PlansAdminApi): PlansController {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const result = await api.list();
      setPlans(
        [...result.plans].sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug)),
      );
      setVersion(result.version);
      setError(null);
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      setBusy(true);
      setError(null);
      try {
        await action();
        await refresh();
      } catch (cause) {
        setError(messageOf(cause));
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const create = useCallback(
    async (input: CreatePlanRequest) => {
      await run(() => api.create(input));
    },
    [api, run],
  );
  const update = useCallback(
    async (id: string, input: UpdatePlanRequest) => {
      await run(() => api.update(id, input));
    },
    [api, run],
  );
  const remove = useCallback(
    async (id: string) => {
      await run(() => api.remove(id));
    },
    [api, run],
  );

  return { plans, version, loading, busy, error, refresh, create, update, remove };
}
