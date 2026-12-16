import { z } from 'zod';
import { syncColumnsSchema } from '../common';
import type { SetMeasurements } from '../workout';

/**
 * Workout template contract (Slice 6, #14; Khaled's model change
 * 2026-12-12): one reusable session inside the Workout tab under
 * Quick start (My Templates, Example Templates). "Routine" is the
 * future programme module across days and is not this shape.
 *
 * Templates reference `exercises.id` only; planned sets reuse the
 * workout set measurement fields as targets, with no `completedAt`
 * (workout-only). Starting a template copies it into an active
 * workout whose `sourceTemplateId` names this template; edits
 * during that workout never change the template. Creation is
 * limited by the `max-templates` entitlement, never a plan name.
 *
 * The `index.ts` export line lands with the shared-file grant
 * named on sync #18 (PR #19 touches `index.ts`); until then this
 * file is the staged contract and the mobile feature mirrors it.
 */
export const workoutTemplateSchema = syncColumnsSchema.extend({
  ownerUserId: z.uuid().nullable(),
  /** Seeded example: startable by anyone, read-only, uncounted. */
  isExample: z.boolean(),
  title: z.string().min(1),
  notes: z.string().nullable(),
});
export type WorkoutTemplate = z.infer<typeof workoutTemplateSchema>;

export const workoutTemplateExerciseSchema = syncColumnsSchema.extend({
  templateId: z.uuid(),
  exerciseId: z.uuid(),
  position: z.number().int().nonnegative(),
  restSeconds: z.number().int().nonnegative().default(120),
  notes: z.string().nullable(),
});
export type WorkoutTemplateExercise = z.infer<
  typeof workoutTemplateExerciseSchema
>;

export const workoutTemplateSetSchema = syncColumnsSchema.extend({
  templateExerciseId: z.uuid(),
  position: z.number().int().nonnegative(),
  weightKg: z.number().nonnegative().nullable(),
  reps: z.number().int().positive().nullable(),
  durationSeconds: z.number().int().nonnegative().nullable(),
  distanceMeters: z.number().nonnegative().nullable(),
});
export type WorkoutTemplateSet = z.infer<typeof workoutTemplateSetSchema>;

export * from './errors';
export * from './locales';

/**
 * The four canonical measurement fields a template set can target, named the
 * same way the workout set names them. The app's editor and the localised copy
 * both use it, so it lives here rather than in the feature.
 */
export type TargetField = keyof SetMeasurements;
