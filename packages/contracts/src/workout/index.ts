import { z } from 'zod';
import { syncColumnsSchema } from '../common';

/**
 * Workout contract (Slice 5, #13): the exact shape posted and
 * confirmed on sync #18, including `sourceTemplateId` (renamed from
 * `sourceRoutineId`, 2026-12-12) and the lossless notes amendment.
 * A workout template (Slice 6, #14) is one reusable session under
 * Quick start; starting from one copies it into a new active workout
 * naming it in `sourceTemplateId`, and edits during the workout
 * never change the template. "Routine" is the future programme
 * module and is not this shape.
 *
 * Local DB is the source of truth; these schemas are the shared
 * shape sync (Slice 8) will carry, so every row keeps the sync
 * columns and deletes are tombstones (`deletedAt`), never hard
 * deletes. Measurements are canonical metric (kg, metres, seconds,
 * reps); display units convert at the edge. Template planned sets
 * reuse exactly the set measurement fields as target values.
 */
export const workoutStatusSchema = z.enum(['active', 'finished']);
export type WorkoutStatus = z.infer<typeof workoutStatusSchema>;

export const workoutSchema = syncColumnsSchema.extend({
  /** Null for a guest-local workout on a shared device. */
  ownerUserId: z.uuid().nullable(),
  /** Template this workout was started from, if any (Slice 6 update prompt). */
  sourceTemplateId: z.uuid().nullable(),
  title: z.string().nullable(),
  notes: z.string().nullable(),
  status: workoutStatusSchema,
  startedAt: z.iso.datetime(),
  finishedAt: z.iso.datetime().nullable(),
  /** Running rest derives from these persisted fields, never a timer. */
  restEndsAt: z.iso.datetime().nullable(),
  restDurationSeconds: z.number().int().positive().nullable(),
});
export type Workout = z.infer<typeof workoutSchema>;

export const workoutExerciseSchema = syncColumnsSchema.extend({
  workoutId: z.uuid(),
  exerciseId: z.uuid(),
  position: z.number().int().nonnegative(),
  /** Finite positive integer, same rule the repositories enforce. */
  restSeconds: z.number().int().positive(),
  notes: z.string().nullable(),
});
export type WorkoutExercise = z.infer<typeof workoutExerciseSchema>;

export const workoutSetSchema = syncColumnsSchema.extend({
  workoutExerciseId: z.uuid(),
  position: z.number().int().nonnegative(),
  weightKg: z.number().nonnegative().nullable(),
  reps: z.number().int().positive().nullable(),
  durationSeconds: z.number().int().nonnegative().nullable(),
  distanceMeters: z.number().nonnegative().nullable(),
  completedAt: z.iso.datetime().nullable(),
});
export type WorkoutSet = z.infer<typeof workoutSetSchema>;

/**
 * Canonical metric measurement fields for one set. Template planned
 * sets reuse exactly these fields as target values.
 */
export type SetMeasurements = Pick<
  WorkoutSet,
  'weightKg' | 'reps' | 'durationSeconds' | 'distanceMeters'
>;

export * from './errors';
export * from './locales';
