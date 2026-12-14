import { useCallback, useEffect, useState } from 'react';
import type {
  CatalogExercise,
  CreateCatalogExerciseRequest,
  UpdateCatalogExerciseRequest,
} from '@avuny/workout-contracts';
import { CatalogAdminError, type CatalogAdminApi } from './api';

export interface CatalogController {
  exercises: CatalogExercise[];
  version: number;
  loading: boolean;
  busy: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  create: (input: CreateCatalogExerciseRequest) => Promise<void>;
  update: (id: string, input: UpdateCatalogExerciseRequest) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

function messageOf(error: unknown): string {
  if (error instanceof CatalogAdminError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Try again.';
}

/**
 * Catalog admin state, kept out of the screen. Every mutation re-reads the
 * list, so the screen shows what the server holds (and the catalog version
 * phones will delta from), never an optimistic guess.
 */
export function useCatalog(api: CatalogAdminApi): CatalogController {
  const [exercises, setExercises] = useState<CatalogExercise[]>([]);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const result = await api.list();
      setExercises([...result.exercises].sort((a, b) => a.name.localeCompare(b.name)));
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
    async (input: CreateCatalogExerciseRequest) => {
      await run(() => api.create(input));
    },
    [api, run],
  );
  const update = useCallback(
    async (id: string, input: UpdateCatalogExerciseRequest) => {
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

  return { exercises, version, loading, busy, error, refresh, create, update, remove };
}
