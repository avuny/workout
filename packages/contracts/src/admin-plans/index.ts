import { z } from 'zod';
import { limitsSchema, planSchema } from '../entitlements';

/**
 * Admin plan management (#27 plans/limits slice, on the #15 slice-1 shapes).
 * The plan row itself is `planSchema`; these are only the write requests and
 * the versioned list response, mirroring the catalog admin contracts. The
 * slug is a display/seed key, so it is set at creation and never renamed:
 * enforcement gates on features/limits, never on the slug.
 */
export const createPlanRequestSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens.'),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable(),
  isDefault: z.boolean(),
  sortOrder: z.number().int(),
  features: planSchema.shape.features,
  limits: limitsSchema,
});
export type CreatePlanRequest = z.infer<typeof createPlanRequestSchema>;

// Explicit fields, not .partial(): an empty update must not pass, and the
// slug is deliberately absent (immutable after creation).
export const updatePlanRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    isDefault: z.boolean().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
    features: planSchema.shape.features.optional(),
    limits: limitsSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' });
export type UpdatePlanRequest = z.infer<typeof updatePlanRequestSchema>;

/** Versioned like the catalog: every plan mutation bumps `version`. */
export const adminPlansResponseSchema = z.object({
  version: z.number().int().min(0),
  plans: z.array(planSchema),
});
export type AdminPlansResponse = z.infer<typeof adminPlansResponseSchema>;
