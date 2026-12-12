import type { Entitlements, Exercise } from '@avuny/workout-contracts';
import type { exerciseTypeSchema } from '@avuny/workout-contracts';

/**
 * Feature types (books web pattern). Exercise and entitlement shapes
 * re-export contract types and are never redefined here.
 *
 * The workout shapes below are the exact shape posted and coordinated
 * on issue #18 for Slice 5. They move to `packages/contracts/src/workout.ts`
 * and become re-exports here once the shared contract edit named on
 * issue #18 is unblocked; feature code imports them from this file either
 * way, so that move does not change call sites.
 */
export type { Entitlements, Exercise };
export type ExerciseType = typeof exerciseTypeSchema._output;

export type WorkoutStatus = 'active' | 'finished';
export type WeightUnit = 'kg' | 'lb';

export interface Workout {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  ownerUserId: string | null;
  /** Template this workout was started from, if any (Slice 6 update prompt). */
  sourceTemplateId: string | null;
  title: string | null;
  notes: string | null;
  status: WorkoutStatus;
  startedAt: string;
  finishedAt: string | null;
  restEndsAt: string | null;
  restDurationSeconds: number | null;
}

export interface WorkoutExercise {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  workoutId: string;
  exerciseId: string;
  position: number;
  restSeconds: number;
  notes: string | null;
}

export interface WorkoutSet {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  workoutExerciseId: string;
  position: number;
  weightKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  completedAt: string | null;
}

/**
 * Canonical metric measurement fields for one set. Storage is always
 * kg, metres, seconds and reps; display units convert at the edge.
 * Template planned sets reuse exactly these fields as target values.
 */
export type SetMeasurements = Pick<
  WorkoutSet,
  'weightKg' | 'reps' | 'durationSeconds' | 'distanceMeters'
>;

export interface WorkoutExerciseDetail {
  workoutExercise: WorkoutExercise;
  /** Joined exercise row, including tombstoned rows for history display. */
  exercise: Exercise;
  sets: WorkoutSet[];
}

export interface WorkoutDetail {
  workout: Workout;
  exercises: WorkoutExerciseDetail[];
}

export interface WorkoutSummary {
  exerciseCount: number;
  completedSetCount: number;
  totalSetCount: number;
  /** Sum of weightKg * reps over completed sets that carry both. */
  volumeKg: number;
  durationSeconds: number;
}
