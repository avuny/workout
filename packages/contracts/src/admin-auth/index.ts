import { z } from 'zod';
import { permissionCatalog } from '../common';

/**
 * Platform admin auth boundary (Slice 2, #10). Deliberately separate from the
 * mobile auth contracts: the admin API never accepts a mobile user session
 * (docs/architecture.md), so it has its own sign-in, its own tokens and its
 * own account shape.
 */
export const permissionSchema = z.enum(permissionCatalog);

export const adminSignInRequestSchema = z.object({
  email: z.email().transform((value) => value.trim().toLowerCase()),
  password: z.string().min(8).max(200),
});

export const adminAccountSchema = z.object({
  id: z.uuid(),
  email: z.email(),
});

export const adminSignInResponseSchema = z.object({
  token: z.string().min(1),
  expiresAt: z.iso.datetime(),
  admin: adminAccountSchema,
  permissions: z.array(permissionSchema),
});

export const adminSessionResponseSchema = z.object({
  admin: adminAccountSchema,
  permissions: z.array(permissionSchema),
  expiresAt: z.iso.datetime(),
});

export type AdminSignInRequest = z.infer<typeof adminSignInRequestSchema>;
export type AdminSignInResponse = z.infer<typeof adminSignInResponseSchema>;
export type AdminAccount = z.infer<typeof adminAccountSchema>;
export type AdminSessionResponse = z.infer<typeof adminSessionResponseSchema>;
