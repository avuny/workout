import type {
  Exercise,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '@avuny/workout-contracts';
import type { exerciseTypeSchema } from '@avuny/workout-contracts';

/**
 * Feature types (books web pattern). Exercise, entitlement and
 * workout shapes re-export contract types and are never redefined
 * here. The workout shape lives in
 * `packages/contracts/src/workout.ts` (Slice 5, #13; shared edit
 * named on sync #18, taking-files notice 7691694603, after the 2a
 * contracts base landed in PR #33); feature code imports from this
 * file either way, so the move changed no call sites.
 */
export type { Entitlements, Exercise } from '@avuny/workout-contracts';
export type {
  SetMeasurements,
  Workout,
  WorkoutExercise,
  WorkoutSet,
  WorkoutStatus,
} from '@avuny/workout-contracts';
export type ExerciseType = typeof exerciseTypeSchema._output;

export type WeightUnit = 'kg' | 'lb';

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
