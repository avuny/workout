import { useCallback, useEffect, useState } from 'react';
import type { AdminSlide, UpdateSlideRequest } from '@avuny/workout-contracts';
import { SlideAdminError, type SlideAdminApi, type SlideImageFile } from './api';

export interface SlidesController {
  slides: AdminSlide[];
  loading: boolean;
  busy: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  /** The image is uploaded first; the slide is created from what the adapter stored. */
  create: (input: { title: string; subtitle: string | null }, file: SlideImageFile) => Promise<void>;
  update: (id: string, input: UpdateSlideRequest) => Promise<void>;
  setActive: (id: string, isActive: boolean) => Promise<void>;
  move: (id: string, direction: 'up' | 'down') => Promise<void>;
}

function messageOf(error: unknown): string {
  if (error instanceof SlideAdminError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Try again.';
}

/**
 * Slides admin state, kept out of the screen so the rules can be tested without a
 * DOM. Every mutation re-reads the list, so the screen always shows what the
 * adapter (later, the server) actually holds rather than an optimistic guess.
 */
export function useSlides(api: SlideAdminApi): SlidesController {
  const [slides, setSlides] = useState<AdminSlide[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setSlides(await api.list());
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
    async (input: { title: string; subtitle: string | null }, file: SlideImageFile) => {
      await run(async () => {
        const image = await api.uploadImage(file);
        await api.create({ ...input, ...image });
      });
    },
    [api, run],
  );

  const update = useCallback(
    async (id: string, input: UpdateSlideRequest) => {
      await run(() => api.update(id, input));
    },
    [api, run],
  );

  const setActive = useCallback(
    async (id: string, isActive: boolean) => {
      await run(() => api.setActive(id, isActive));
    },
    [api, run],
  );

  const move = useCallback(
    async (id: string, direction: 'up' | 'down') => {
      const ordered = [...slides].sort((a, b) => a.position - b.position);
      const index = ordered.findIndex((slide) => slide.id === id);
      const target = direction === 'up' ? index - 1 : index + 1;
      if (index < 0 || target < 0 || target >= ordered.length) return;
      const next = [...ordered];
      const [moved] = next.splice(index, 1);
      if (!moved) return;
      next.splice(target, 0, moved);
      await run(() => api.reorder(next.map((slide) => slide.id)));
    },
    [api, run, slides],
  );

  return { slides, loading, busy, error, refresh, create, update, setActive, move };
}
