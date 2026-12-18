import {
  historyEntries,
  type HistoryEntry,
  type WorkoutDetail,
} from '../../workouts';

/**
 * History list semantics live with the workout domain logic and are
 * re-exported here so the history feature has one import surface:
 * finished, non-tombstoned workouts, newest first, with derived
 * title, duration and summary.
 */
export { historyEntries, type HistoryEntry };

export function historyEntryFor(
  details: readonly WorkoutDetail[],
  workoutId: string,
  now: Date,
  defaultTitle: (date: string) => string,
): HistoryEntry | null {
  return (
    historyEntries(details, now, defaultTitle).find(
      (entry) => entry.detail.workout.id === workoutId,
    ) ?? null
  );
}
