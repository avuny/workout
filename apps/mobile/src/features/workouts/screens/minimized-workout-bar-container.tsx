import { useEffect, useRef, useState } from 'react';
import { FROZEN_FOR_CAPTURE } from '../lib/capture-clock';
import { MinimizedWorkoutBar } from '../../../../components/avuny/workouts/minimized-workout-bar';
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
  // Read by the tick, which lives in an effect that must not re-subscribe each
  // time the active workout changes.
  const active = useRef<Workout | null>(null);

  useEffect(() => {
    if (!ownerReady) return;
    let cancelled = false;
    async function refresh() {
      try {
        const repository =
          injectedRepository ?? (await getLocalWorkoutRepository());
        const current = await repository.getActiveWorkout(ownerUserId);
        if (!cancelled) setWorkout(current?.workout ?? null);
      } catch {
        if (!cancelled) setWorkout(null);
      }
    }
    void refresh();
    // 1s display tick; re-read the DB only every 5th tick (5s), so
    // the bar picks up start/finish/discard without a read per second.
    let ticks = 0;
    const timer = setInterval(() => {
      // No session, nothing to tick: the bar shows nothing, so a re-render
      // every second is work with no display behind it. That is the app's
      // state most of the time.
      if (!FROZEN_FOR_CAPTURE && active.current) setNow(new Date());
      ticks += 1;
      if (ticks % 5 === 0) void refresh();
    }, 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [injectedRepository, ownerReady, ownerUserId]);

  useEffect(() => {
    active.current = workout;
  }, [workout]);

  return (
    <MinimizedWorkoutBar
      copy={copy}
      now={now}
      onPress={onPress}
      workout={workout}
    />
  );
}
