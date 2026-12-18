import { useEffect, useState } from 'react';
import { MinimizedWorkoutBar } from '../components/minimized-workout-bar';
import { useOwnerUserId } from '../hooks/use-owner-user-id';
import { getLocalWorkoutRepository } from '../lib/local-repository';
import type { WorkoutRepository } from '../lib/repository';
import type { Workout } from '../types';
import { workoutCopy } from '../../../i18n/screen-copy';
import { createTranslator } from '../../../i18n/translate';

/**
 * Minimized bar container mounted by the tabs layout: reads the
 * active workout from the local DB (source of truth) so the bar is
 * correct on every tab and after kill/relaunch. Elapsed/rest derive
 * from persisted timestamps; the 1s tick is display-only and the 5s
 * re-read picks up start/finish/discard from the Workout tab.
 */
export function MinimizedWorkoutBarContainer({
  repository: injectedRepository,
  ownerUserId: injectedOwnerUserId,
  locale,
  onPress,
}: {
  repository?: WorkoutRepository;
  /** Owner for scoping; explicit null = guest, omitted = local session. */
  ownerUserId?: string | null;
  locale?: 'en' | 'ar';
  onPress: () => void;
}) {
  const copy = workoutCopy(createTranslator(locale ?? 'en')).bar;
  const { ownerUserId, ownerReady } = useOwnerUserId(injectedOwnerUserId);
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!ownerReady) return;
    let cancelled = false;
    async function refresh() {
      try {
        const repository =
          injectedRepository ?? (await getLocalWorkoutRepository());
        const active = await repository.getActiveWorkout(ownerUserId);
        if (!cancelled) setWorkout(active?.workout ?? null);
      } catch {
        if (!cancelled) setWorkout(null);
      }
    }
    void refresh();
    // 1s display tick; re-read the DB only every 5th tick (5s), so
    // the bar picks up start/finish/discard without a read per second.
    let ticks = 0;
    const timer = setInterval(() => {
      setNow(new Date());
      ticks += 1;
      if (ticks % 5 === 0) void refresh();
    }, 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [injectedRepository, ownerReady, ownerUserId]);

  return (
    <MinimizedWorkoutBar
      copy={copy}
      now={now}
      onPress={onPress}
      workout={workout}
    />
  );
}
