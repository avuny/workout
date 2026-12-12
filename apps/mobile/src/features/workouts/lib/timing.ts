import type { Workout } from '../types';

function secondsBetween(fromIso: string, to: Date): number {
  return Math.floor((to.getTime() - Date.parse(fromIso)) / 1000);
}

/**
 * Elapsed workout time derives from `started_at`, never a running
 * counter, so backgrounding, app kill and relaunch all show the
 * correct elapsed time from the persisted row alone.
 */
export function elapsedSeconds(
  workout: Pick<Workout, 'startedAt' | 'finishedAt'>,
  now: Date,
): number {
  const end = workout.finishedAt ? new Date(workout.finishedAt) : now;
  return Math.max(0, secondsBetween(workout.startedAt, end));
}

/** Rest timer end for a set completed at `completedAt`. */
export function restEndsAt(completedAt: Date, restSeconds: number): string {
  return new Date(completedAt.getTime() + restSeconds * 1000).toISOString();
}

/**
 * Rest remaining derives from the persisted `rest_ends_at`, so it also
 * survives kill/relaunch. Zero means no rest is running.
 */
export function restRemainingSeconds(
  workout: Pick<Workout, 'restEndsAt'>,
  now: Date,
): number {
  if (!workout.restEndsAt) return 0;
  return Math.max(
    0,
    secondsBetween(now.toISOString(), new Date(workout.restEndsAt)),
  );
}

export function isRestActive(
  workout: Pick<Workout, 'restEndsAt'>,
  now: Date,
): boolean {
  return restRemainingSeconds(workout, now) > 0;
}

export const DEFAULT_REST_SECONDS = 120;
