import { z } from 'zod';
import { uuidSchema } from '../common';
import { entitlementOverrideSchema, limitOverridesSchema } from '../entitlements';

/**
 * Admin per-user entitlement overrides (#15 slice 4, on the slice-1 shapes).
 * The override row itself is `entitlementOverrideSchema`; these are only the
 * write requests and the versioned list response, mirroring the admin plans
 * contracts. A grant must do something: a plan, at least one limit override,
 * or both. Expiry is always required (an override never grants forever);
 * that it lies in the future is a service rule, checked against the clock.
 */
const grantShape = {
  planId: uuidSchema.nullable(),
  limitOverrides: limitOverridesSchema,
};

function grantsSomething(value: { planId: string | null; limitOverrides: object }): boolean {
  return value.planId !== null || Object.keys(value.limitOverrides).length > 0;
}

export const createOverrideRequestSchema = z
  .object({
    userId: uuidSchema,
    ...grantShape,
    expiresAt: z.iso.datetime(),
  })
  .refine(grantsSomething, {
    message: 'Grant a plan, at least one limit override, or both.',
  });
export type CreateOverrideRequest = z.infer<typeof createOverrideRequestSchema>;

// Explicit fields, not .partial(): an empty update must not pass, and the
// userId is deliberately absent (an override never moves between users).
// Revoking is DELETE, so revokedAt is absent here too.
export const updateOverrideRequestSchema = z
  .object({
    planId: uuidSchema.nullable().optional(),
    limitOverrides: limitOverridesSchema.optional(),
    expiresAt: z.iso.datetime().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' });
export type UpdateOverrideRequest = z.infer<typeof updateOverrideRequestSchema>;

/** Versioned like the plans list: every override mutation bumps `version`. */
export const adminOverridesResponseSchema = z.object({
  version: z.number().int().min(0),
  overrides: z.array(entitlementOverrideSchema),
});
export type AdminOverridesResponse = z.infer<typeof adminOverridesResponseSchema>;
