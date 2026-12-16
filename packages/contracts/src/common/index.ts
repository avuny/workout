import { z } from 'zod';
export const uuidSchema = z.uuid();
export const syncColumnsSchema = z.object({
  id: uuidSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  deletedAt: z.iso.datetime().nullable(),
});
export const errorCodeSchema = z.enum(['VALIDATION', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'LIMIT_EXCEEDED', 'FEATURE_NOT_ENABLED']);
export type ErrorCode = z.infer<typeof errorCodeSchema>;
export const permissionCatalog = [
  'auth:session:read',
  'catalog:read',
  'catalog:write',
  'plans:write',
  'slides:write',
  'users:override',
  'audit:read',
] as const;
export type Permission = (typeof permissionCatalog)[number];
