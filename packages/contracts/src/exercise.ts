import { z } from 'zod';
import { syncColumnsSchema } from './common';
export const equipmentSchema = z.enum(['none','barbell','dumbbell','kettlebell','machine','plate','resistance-band','suspension-band','other']);
export const muscleSchema = z.enum(['abdominals','abductors','adductors','biceps','calves','cardio','chest','forearms','full-body','glutes','hamstrings','lats','lower-back','neck','quadriceps','shoulders','traps','triceps','upper-back','other']);
export const exerciseTypeSchema = z.enum(['weight-reps','bodyweight-reps','weighted-bodyweight','assisted-bodyweight','duration','duration-weight','distance-duration','weight-distance']);
export const exerciseSchema = syncColumnsSchema.extend({
  name: z.string().min(1), equipment: equipmentSchema, primaryMuscle: muscleSchema,
  secondaryMuscles: z.array(muscleSchema), exerciseType: exerciseTypeSchema,
  assetUrl: z.url().nullable(), isCustom: z.boolean(), ownerUserId: z.uuid().nullable(),
});
export type Exercise = z.infer<typeof exerciseSchema>;
