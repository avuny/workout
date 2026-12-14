import { z } from 'zod';
export const featureSchema = z.enum(['sync', 'charts', 'ai-plan']);
export const limitSchema = z.enum(['max-templates', 'max-exercises-per-workout', 'max-custom-exercises']);
export const entitlementsSchema = z.object({
  plan: z.string(), features: z.array(featureSchema),
  limits: z.record(limitSchema, z.number().int().nonnegative()),
  expiresAt: z.iso.datetime().nullable(), version: z.number().int(),
});
export type Entitlements = z.infer<typeof entitlementsSchema>;
