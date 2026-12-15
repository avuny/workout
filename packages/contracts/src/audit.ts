import { z } from 'zod';

/**
 * Admin audit trail (#27). Every successful admin mutation is recorded with
 * the acting admin, what was touched and when, so a change to the catalog or
 * the slides can be traced back to a person. Read-only over the API: there is
 * no write route; the server records as a side effect of the mutation itself.
 */
export const auditActionSchema = z.enum(['create', 'update', 'delete']);

export const auditEntrySchema = z.object({
  id: z.uuid(),
  at: z.iso.datetime(),
  /** The admin account that made the change. */
  actorAdminId: z.uuid(),
  action: auditActionSchema,
  /** HTTP method as it arrived, so a reader can tell a replace from a patch. */
  method: z.enum(['POST', 'PATCH', 'DELETE']),
  /** Route pattern, not the concrete URL: ids belong in `resource`. */
  path: z.string().min(1),
  /** First segment under /admin, e.g. `catalog` or `slides`. */
  resource: z.string().min(1),
});

export const adminAuditResponseSchema = z.object({
  /** Newest first, capped at `limit`. */
  entries: z.array(auditEntrySchema),
  /** Everything recorded since boot, including entries dropped from the cap. */
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
});

export type AuditAction = z.infer<typeof auditActionSchema>;
export type AuditEntry = z.infer<typeof auditEntrySchema>;
export type AdminAuditResponse = z.infer<typeof adminAuditResponseSchema>;
