import { useCallback, useEffect, useState } from 'react';
import type {
  CreateOverrideRequest,
  EntitlementOverride,
  Entitlements,
  Plan,
  UpdateOverrideRequest,
} from '@avuny/workout-contracts';
import type { PlansAdminApi } from '../plans/api';
import { OverridesAdminError, type OverridesAdminApi } from './api';

export interface OverridesController {
  overrides: EntitlementOverride[];
  version: number;
  /** Active plans, for the grant picker; enforcement never reads the slug. */
  plans: Plan[];
  loading: boolean;
  busy: boolean;
  error: string | null;
  preview: Entitlements | null;
  previewUserId: string | null;
  refresh: (userId?: string) => Promise<void>;
  create: (input: CreateOverrideRequest) => Promise<boolean>;
  update: (id: string, input: UpdateOverrideRequest) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
  loadPreview: (userId: string) => Promise<void>;
}

function messageOf(error: unknown): string {
  if (error instanceof OverridesAdminError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Try again.';
}

/**
 * Overrides admin state, kept out of the screen (#15 slice 5). Every
 * mutation re-reads the list, so the screen shows what the server holds
 * (and the config version the write bumped to), never an optimistic
 * guess. The preview is the server's own resolution, not re-derived here.
 */
export function useOverrides(api: OverridesAdminApi, plansApi: PlansAdminApi): OverridesController {
  const [overrides, setOverrides] = useState<EntitlementOverride[]>([]);
  const [version, setVersion] = useState(0);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Entitlements | null>(null);
  const [previewUserId, setPreviewUserId] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | undefined>(undefined);

  const refresh = useCallback(
    async (userId?: string) => {
      setFilter(userId);
      try {
        const [result, planResult] = await Promise.all([api.list(userId), plansApi.list()]);
        setOverrides(
          [...result.overrides].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        );
        setVersion(result.version);
        setPlans(planResult.plans.filter((plan) => plan.isActive));
        setError(null);
      } catch (cause) {
        setError(messageOf(cause));
      } finally {
        setLoading(false);
      }
    },
    [api, plansApi],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = useCallback(
    async (action: () => Promise<unknown>): Promise<boolean> => {
      setBusy(true);
      setError(null);
      try {
        await action();
        await refresh(filter);
        return true;
      } catch (cause) {
        setError(messageOf(cause));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refresh, filter],
  );

  const create = useCallback(
    (input: CreateOverrideRequest) => run(() => api.create(input)),
    [api, run],
  );
  const update = useCallback(
    (id: string, input: UpdateOverrideRequest) => run(() => api.update(id, input)),
    [api, run],
  );
  const remove = useCallback((id: string) => run(() => api.remove(id)), [api, run]);

  const loadPreview = useCallback(
    async (userId: string) => {
      setBusy(true);
      setError(null);
      try {
        setPreview(await api.preview(userId));
        setPreviewUserId(userId);
      } catch (cause) {
        setError(messageOf(cause));
      } finally {
        setBusy(false);
      }
    },
    [api],
  );

  return {
    overrides,
    version,
    plans,
    loading,
    busy,
    error,
    preview,
    previewUserId,
    refresh,
    create,
    update,
    remove,
    loadPreview,
  };
}
