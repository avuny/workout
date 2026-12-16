import type { AuditAction, AuditEntry } from '@avuny/workout-contracts';
import { InMemoryAuditRepository, type AuditRepository } from '@avuny/workout-db';
import type { MutationRecord } from '../../route-builder';

/**
 * Audit trail for admin mutations (#27, durability gap 7).
 *
 * Entries persist behind the shared `AuditRepository` port
 * (packages/db, migration `0009`): platform-server binds Postgres when
 * `DATABASE_URL` is set and the in-memory store otherwise, the same
 * call plans/overrides already make. The log itself holds no entries;
 * `limit` is the read window, not a storage cap, and `total` counts
 * everything recorded so the panel can name the older history beyond
 * the window.
 *
 * Only successful mutations are recorded, by the route builder after
 * the handler returns a non-error status. A refused write changed
 * nothing, and the request log already carries the 401/403. The write
 * still lands beside the mutation, not inside its transaction — that
 * half of gap 7 needs each mutating store to carry the audit insert
 * in its own batch and stays open.
 */
export interface AuditLog {
  record(record: MutationRecord, at?: Date): Promise<AuditEntry>;
  list(): Promise<{ entries: AuditEntry[]; total: number; limit: number }>;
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
  options: {
    limit?: number;
    now?: () => Date;
    newId?: () => string;
    /** Dev/test default is in-memory; the composition root binds Postgres. */
    repository?: AuditRepository;
  } = {},
): AuditLog {
  const limit = Math.max(1, Math.floor(options.limit ?? DEFAULT_LIMIT));
  const now = options.now ?? (() => new Date());
  const newId = options.newId ?? (() => crypto.randomUUID());
  const repository = options.repository ?? new InMemoryAuditRepository();

  return {
    async record(record, at = now()) {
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
      await repository.append(entry);
      return entry;
    },
    async list() {
      const { entries, total } = await repository.list(limit);
      return { entries, total, limit };
    },
  };
}
