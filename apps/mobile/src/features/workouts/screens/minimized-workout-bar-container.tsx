import { useEffect, useState } from 'react';
import { MinimizedWorkoutBar } from '../components/minimized-workout-bar';
import { getLocalWorkoutRepository } from '../lib/local-repository';
import type { WorkoutRepository } from '../lib/repository';
import type { Workout } from '../types';

/**
 * Minimized bar container mounted by the tabs layout: reads the
 * active workout from the local DB (source of truth) so the bar is
 * correct on every tab and after kill/relaunch. Elapsed/rest derive
 * from persisted timestamps; the 1s tick is display-only and the 5s
 * re-read picks up start/finish/discard from the Workout tab.
 */
export function MinimizedWorkoutBarContainer({
  repository: injectedRepository,
  ownerUserId = null,
  onPress,
}: {
  repository?: WorkoutRepository;
  ownerUserId?: string | null;
  onPress: () => void;
}) {
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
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
    const timer = setInterval(() => {
      setNow(new Date());
      void refresh();
    }, 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [injectedRepository, ownerUserId]);

  return (
    <MinimizedWorkoutBar
      copy={{ inProgress: 'Workout in progress', rest: 'Rest' }}
      now={now}
      onPress={onPress}
      workout={workout}
    />
  );
}
