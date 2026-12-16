import { z } from 'zod';
import { syncColumnsSchema } from '../common';
export const equipmentSchema = z.enum(['none','barbell','dumbbell','kettlebell','machine','plate','resistance-band','suspension-band','other']);
export const muscleSchema = z.enum(['abdominals','abductors','adductors','biceps','calves','cardio','chest','forearms','full-body','glutes','hamstrings','lats','lower-back','neck','quadriceps','shoulders','traps','triceps','upper-back','other']);
export const exerciseTypeSchema = z.enum(['weight-reps','bodyweight-reps','weighted-bodyweight','assisted-bodyweight','duration','duration-weight','distance-duration','weight-distance']);
export const exerciseSchema = syncColumnsSchema.extend({
  name: z.string().min(1), equipment: equipmentSchema, primaryMuscle: muscleSchema,
  secondaryMuscles: z.array(muscleSchema), exerciseType: exerciseTypeSchema,
  assetUrl: z.url().nullable(), isCustom: z.boolean(), ownerUserId: z.uuid().nullable(),
});
export type Exercise = z.infer<typeof exerciseSchema>;

/** Slice 3 (#11) catalog wire shapes. Catalog rows are global: never custom, never owned. */
export const catalogExerciseSchema = exerciseSchema.extend({
  isCustom: z.literal(false),
  ownerUserId: z.null(),
  catalogVersion: z.number().int().min(0),
});
export type CatalogExercise = z.infer<typeof catalogExerciseSchema>;

/**
 * Delta since a client's stored catalog version. `version` is the new
 * catalog version; upserts carry full catalog rows, deletedIds tombstone
 * catalog rows only. Clients must never let a delta overwrite custom rows.
 */
export const exerciseCatalogDeltaSchema = z.object({
  version: z.number().int().min(0),
  sinceVersion: z.number().int().min(0),
  upserts: z.array(catalogExerciseSchema),
  deletedIds: z.array(z.uuid()),
});
export type ExerciseCatalogDelta = z.infer<typeof exerciseCatalogDeltaSchema>;

export const catalogDeltaQuerySchema = z.object({
  sinceVersion: z.coerce.number().int().min(0).default(0),
});
export type CatalogDeltaQuery = z.infer<typeof catalogDeltaQuerySchema>;

/** Platform-admin catalog management (Slice 2 shell). assetUrl only until the image provider is chosen. */
export const createCatalogExerciseRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  equipment: equipmentSchema,
  primaryMuscle: muscleSchema,
  secondaryMuscles: z.array(muscleSchema).default([]),
  exerciseType: exerciseTypeSchema,
  assetUrl: z.url().nullable().default(null),
});
export type CreateCatalogExerciseRequest = z.infer<typeof createCatalogExerciseRequestSchema>;

// Explicit fields, not .partial(): partial would keep the create defaults,
// so an empty update would fill assetUrl/secondaryMuscles and pass.
export const updateCatalogExerciseRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    equipment: equipmentSchema.optional(),
    primaryMuscle: muscleSchema.optional(),
    secondaryMuscles: z.array(muscleSchema).optional(),
    exerciseType: exerciseTypeSchema.optional(),
    assetUrl: z.url().nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' });
export type UpdateCatalogExerciseRequest = z.infer<typeof updateCatalogExerciseRequestSchema>;

export const adminCatalogExercisesResponseSchema = z.object({
  version: z.number().int().min(0),
  exercises: z.array(catalogExerciseSchema),
});
export type AdminCatalogExercisesResponse = z.infer<typeof adminCatalogExercisesResponseSchema>;

export const catalogErrorCodeSchema = z.enum(['VALIDATION', 'EXERCISE_NOT_FOUND']);
export type CatalogErrorCode = z.infer<typeof catalogErrorCodeSchema>;
export const catalogErrorMessages: Record<CatalogErrorCode, { en: string; ar: string }> = {
  VALIDATION: { en: 'Check the exercise fields and try again.', ar: 'تحقق من حقول التمرين وحاول مرة أخرى.' },
  EXERCISE_NOT_FOUND: { en: 'That exercise no longer exists. Reload and try again.', ar: 'هذا التمرين لم يعد موجودًا. أعد التحميل وحاول مرة أخرى.' },
};
