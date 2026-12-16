import { z } from 'zod';
import { syncColumnsSchema, uuidSchema } from '../common';

export const featureSchema = z.enum(['sync', 'charts', 'ai-plan']);
export type Feature = z.infer<typeof featureSchema>;

export const limitSchema = z.enum([
  'max-templates',
  'max-exercises-per-workout',
  'max-custom-exercises',
]);
export type Limit = z.infer<typeof limitSchema>;

/** A limit value: a non-negative cap, or null for unlimited (no magic number). */
export const limitValueSchema = z.number().int().nonnegative().nullable();
export type LimitValue = z.infer<typeof limitValueSchema>;

/** Complete limits record: every limit key is always present. */
export const limitsSchema = z.object({
  'max-templates': limitValueSchema,
  'max-exercises-per-workout': limitValueSchema,
  'max-custom-exercises': limitValueSchema,
});
export type Limits = z.infer<typeof limitsSchema>;

/** Partial limits, for per-user overrides layered on top of a plan. */
export const limitOverridesSchema = limitsSchema.partial();
export type LimitOverrides = z.infer<typeof limitOverridesSchema>;

const featuresSchema = z
  .array(featureSchema)
  .refine((features) => new Set(features).size === features.length, {
    message: 'features must not contain duplicates',
  });

/**
 * An admin-configured plan (Slice 7, #15). The slug is a display/seed key
 * only: enforcement checks features and limits, never the plan name.
 * Exactly one active plan is the default (guest/Free); deleting a plan is
 * deactivation (`isActive: false` plus the sync tombstone), and the
 * default plan cannot be deactivated.
 */
export const planSchema = syncColumnsSchema.extend({
  slug: z.string().min(1),
  name: z.string().min(1),
  description: z.string().nullable(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.number().int(),
  features: featuresSchema,
  limits: limitsSchema,
});
export type Plan = z.infer<typeof planSchema>;

/**
 * An admin grant for one user: a plan and/or custom limit overrides, always
 * expiring. Expired or revoked overrides stop applying at read time; when
 * several are active, the latest created wins.
 */
export const entitlementOverrideSchema = syncColumnsSchema.extend({
  userId: uuidSchema,
  planId: uuidSchema.nullable(),
  limitOverrides: limitOverridesSchema,
  expiresAt: z.iso.datetime(),
  revokedAt: z.iso.datetime().nullable(),
});
export type EntitlementOverride = z.infer<typeof entitlementOverrideSchema>;

export const entitlementsSourceSchema = z.enum(['guest', 'default', 'override']);
export type EntitlementsSource = z.infer<typeof entitlementsSourceSchema>;

/**
 * The effective entitlements payload served to clients: resolved features
 * and limits plus the config version they came from. `plan` is the plan
 * slug for display only; clients gate on `features`/`limits`.
 */
export const entitlementsSchema = z.object({
  plan: z.string(),
  planId: uuidSchema.nullable(),
  features: featuresSchema,
  limits: limitsSchema,
  expiresAt: z.iso.datetime().nullable(),
  version: z.number().int().nonnegative(),
  issuedAt: z.iso.datetime(),
  source: entitlementsSourceSchema,
});
export type Entitlements = z.infer<typeof entitlementsSchema>;

export * from './locales/en';
export * from './locales/ar';
