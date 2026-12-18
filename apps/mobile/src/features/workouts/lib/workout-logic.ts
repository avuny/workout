import type {
  Entitlements,
  SetMeasurements,
  Workout,
  WorkoutDetail,
  WorkoutSummary,
} from '../types';
import { elapsedSeconds } from './timing';

/** Non-tombstoned rows in display order. */
export function orderedByPosition<
  T extends { position: number; deletedAt: string | null },
>(rows: readonly T[]): T[] {
  return rows
    .filter((row) => row.deletedAt === null)
    .sort((a, b) => a.position - b.position);
}

/**
 * Moves one row to a new index and rewrites positions `0..n-1`.
 * Reorder persists by writing the returned positions in one transaction.
 */
export function moveToPosition<T extends { id: string; position: number }>(
  rows: readonly T[],
  id: string,
  toIndex: number,
): T[] {
  const ordered = [...rows].sort((a, b) => a.position - b.position);
  const fromIndex = ordered.findIndex((row) => row.id === id);
  if (fromIndex === -1) return ordered;
  const clamped = Math.max(0, Math.min(toIndex, ordered.length - 1));
  const [moved] = ordered.splice(fromIndex, 1);
  ordered.splice(clamped, 0, moved);
  return ordered.map((row, position) => ({ ...row, position }));
}

export type AddExerciseDecision =
  | { allowed: true }
  | { allowed: false; reason: 'limit-exceeded'; limit: number };

/**
 * Entitlement gate for adding an exercise, through the contract limit
 * key only, never a plan name. An absent limit does not block creation
 * until Slice 7 supplies plan limits through the entitlement cache; a
 * supplied limit is enforced here and re-checked on the server for
 * truth once sync exists.
 */
export function canAddExercise(
  currentExerciseCount: number,
  entitlements: Pick<Entitlements, 'limits'> | null,
): AddExerciseDecision {
  const limit = entitlements?.limits?.['max-exercises-per-workout'];
  if (limit === undefined || limit === null) return { allowed: true };
  if (currentExerciseCount >= limit)
    return { allowed: false, reason: 'limit-exceeded', limit };
  return { allowed: true };
}

export function summarizeWorkout(
  detail: WorkoutDetail,
  now: Date,
): WorkoutSummary {
  let completedSetCount = 0;
  let totalSetCount = 0;
  let volumeKg = 0;
  for (const entry of detail.exercises) {
    for (const set of entry.sets) {
      if (set.deletedAt !== null) continue;
      totalSetCount += 1;
      if (set.completedAt !== null) {
        completedSetCount += 1;
        if (set.weightKg !== null && set.reps !== null)
          volumeKg += set.weightKg * set.reps;
      }
    }
  }
  return {
    exerciseCount: detail.exercises.filter(
      (entry) => entry.workoutExercise.deletedAt === null,
    ).length,
    completedSetCount,
    totalSetCount,
    volumeKg,
    durationSeconds: elapsedSeconds(detail.workout, now),
  };
}

/** Display title: the user's title, or one derived from the start date. */
export function workoutTitle(
  workout: Pick<Workout, 'title' | 'startedAt'>,
  defaultTitle: (date: string) => string,
): string {
  if (workout.title) return workout.title;
  const started = new Date(workout.startedAt);
  return defaultTitle(started.toISOString().slice(0, 10));
}

export interface HistoryEntry {
  detail: WorkoutDetail;
  title: string;
  summary: WorkoutSummary;
}

/**
 * History semantics: finished, non-tombstoned workouts, newest first
 * by start time. Duration and summary are derived, never stored.
 */
export function historyEntries(
  details: readonly WorkoutDetail[],
  now: Date,
  defaultTitle: (date: string) => string,
): HistoryEntry[] {
  return details
    .filter(
      (detail) =>
        detail.workout.status === 'finished' &&
        detail.workout.deletedAt === null,
    )
    .sort((a, b) => b.workout.startedAt.localeCompare(a.workout.startedAt))
    .map((detail) => ({
      detail,
      title: workoutTitle(detail.workout, defaultTitle),
      summary: summarizeWorkout(detail, now),
    }));
}

/**
 * Previous-value hints for one exercise: completed set measurements,
 * in set order, from the most recent finished workout owned by the
 * same owner, other than the current one, that contains the exercise
 * with at least one completed set. A later workout whose sets for the
 * exercise are all incomplete does not shadow older completed values.
 * If the exercise appears twice in that workout, the entry with the
 * most completed sets wins (ties go to the earlier entry), so a
 * duplicate entry never silently replaces the main one. Hints are
 * derived by query and are never stored copies on the current workout.
 */
export function previousHints(
  details: readonly WorkoutDetail[],
  exerciseId: string,
  currentWorkoutId: string,
  ownerUserId: string | null,
): SetMeasurements[] {
  const candidates = details
    .filter(
      (detail) =>
        detail.workout.id !== currentWorkoutId &&
        detail.workout.ownerUserId === ownerUserId &&
        detail.workout.status === 'finished' &&
        detail.workout.deletedAt === null,
    )
    .sort((a, b) => b.workout.startedAt.localeCompare(a.workout.startedAt));
  for (const candidate of candidates) {
    const entries = candidate.exercises
      .filter(
        (entry) =>
          entry.workoutExercise.exerciseId === exerciseId &&
          entry.workoutExercise.deletedAt === null,
      )
      .map((entry) => ({
        entry,
        completed: orderedByPosition(entry.sets).filter(
          (set) => set.completedAt !== null,
        ),
      }))
      .filter(({ completed }) => completed.length > 0)
      .sort(
        (a, b) =>
          b.completed.length - a.completed.length ||
          a.entry.workoutExercise.position - b.entry.workoutExercise.position,
      );
    const best = entries[0];
    if (best)
      return best.completed.map((set) => ({
        weightKg: set.weightKg,
        reps: set.reps,
        durationSeconds: set.durationSeconds,
        distanceMeters: set.distanceMeters,
      }));
  }
  return [];
}
