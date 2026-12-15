import type { AuditAction, AuditEntry } from '@avuny/workout-contracts';
import type { MutationRecord } from '../../route-builder';

/**
 * In-memory audit trail for admin mutations (#27).
 *
 * Bounded on purpose: the platform server keeps no database yet (the admin
 * store is in-memory until Postgres is provisioned), so an unbounded log would
 * be a slow memory leak. `total` keeps counting past the cap so the endpoint
 * can say how much has been dropped, and the oldest entries fall off first.
 *
 * Only successful mutations are recorded, by the route builder after the
 * handler returns a non-error status. A refused write changed nothing, and the
 * request log already carries the 401/403.
 */
export interface AuditLog {
  record(record: MutationRecord, at?: Date): AuditEntry;
  list(): { entries: AuditEntry[]; total: number; limit: number };
}

const DEFAULT_LIMIT = 200;

const ACTION_BY_METHOD: Record<MutationRecord['method'], AuditAction> = {
  post: 'create',
  patch: 'update',
  delete: 'delete',
};

/** `/admin/catalog/exercises/:id` -> `catalog`; `/admin/slides` -> `slides`. */
export function resourceFromPath(path: string): string {
  const segments = path.split('/').filter((segment) => segment.length > 0);
  if (segments[0] === 'admin') return segments[1] ?? 'admin';
  return segments[0] ?? 'admin';
}

export function createAuditLog(
  options: { limit?: number; now?: () => Date; newId?: () => string } = {},
): AuditLog {
  const limit = Math.max(1, Math.floor(options.limit ?? DEFAULT_LIMIT));
  const now = options.now ?? (() => new Date());
  const newId = options.newId ?? (() => crypto.randomUUID());
  const entries: AuditEntry[] = [];
  let total = 0;

  return {
    record(record, at = now()) {
      const entry: AuditEntry = {
        id: newId(),
        at: at.toISOString(),
        actorAdminId: record.principal.userId,
        action: ACTION_BY_METHOD[record.method],
        method: record.method.toUpperCase() as AuditEntry['method'],
        path: record.path,
        resource: resourceFromPath(record.path),
        resourceId: record.resourceId,
      };
      total += 1;
      entries.unshift(entry);
      if (entries.length > limit) entries.length = limit;
      return entry;
    },
    list() {
      return { entries: [...entries], total, limit };
    },
  };
}
