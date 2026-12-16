import { auditEntrySchema, type AuditEntry } from '@avuny/workout-contracts';
import { count, desc } from 'drizzle-orm';
import type { Db } from './client';
import { adminAuditEntries } from './schema/admin/audit';

/**
 * Admin audit persistence port (#27 gap 7). The trail used to live in a
 * bounded in-memory log in platform-server, so it died on restart and
 * never spanned instances. It now sits behind the same shape as the
 * plans port: platform-server binds Postgres when `DATABASE_URL` is
 * set (migration `0009`) and the in-memory store otherwise.
 *
 * Append-only by construction: the port has no update or delete, so no
 * caller can rewrite history through it. `list` returns the newest
 * `limit` entries in insertion order (newest first) plus `total`,
 * everything ever recorded, so the panel can say how much older
 * history exists beyond the window it shows.
 */
export interface AuditRepository {
  append(entry: AuditEntry): Promise<void>;
  list(limit: number): Promise<{ entries: AuditEntry[]; total: number }>;
}

/**
 * Dev/test implementation. Keeps every entry (the window is applied on
 * read, like the Postgres query) and loses them on restart; bound only
 * where the composition root says so (no `DATABASE_URL`). A new log
 * over the same instance is a "store reopen": the log holds no state
 * of its own, so reopening proves the persistence shape.
 */
export class InMemoryAuditRepository implements AuditRepository {
  private readonly rows: AuditEntry[] = [];

  async append(entry: AuditEntry): Promise<void> {
    this.rows.push(structuredClone(entry));
  }

  async list(limit: number): Promise<{ entries: AuditEntry[]; total: number }> {
    const entries = [...this.rows].reverse().slice(0, limit);
    return { entries: structuredClone(entries), total: this.rows.length };
  }
}

type AuditRow = typeof adminAuditEntries.$inferSelect;

/** Rows are parsed against the contract: a corrupt row fails loud, never serves. */
const toEntry = (row: AuditRow): AuditEntry =>
  auditEntrySchema.parse({
    id: row.id,
    at: row.at.toISOString(),
    actorAdminId: row.actorAdminId,
    action: row.action,
    method: row.method,
    path: row.path,
    resource: row.resource,
    resourceId: row.resourceId,
  });

/**
 * Postgres implementation (Neon HTTP driver, see client.ts). Ordering
 * is by the identity `seq`, not `at`: insertion order is the order
 * mutations landed, even inside one millisecond.
 */
export class DrizzleAuditRepository implements AuditRepository {
  constructor(private readonly db: Db) {}

  async append(entry: AuditEntry): Promise<void> {
    await this.db.insert(adminAuditEntries).values({
      id: entry.id,
      at: new Date(entry.at),
      actorAdminId: entry.actorAdminId,
      action: entry.action,
      method: entry.method,
      path: entry.path,
      resource: entry.resource,
      resourceId: entry.resourceId,
    });
  }

  async list(limit: number): Promise<{ entries: AuditEntry[]; total: number }> {
    const [rows, totals] = await Promise.all([
      this.db
        .select()
        .from(adminAuditEntries)
        .orderBy(desc(adminAuditEntries.seq))
        .limit(limit),
      this.db.select({ value: count() }).from(adminAuditEntries),
    ]);
    return { entries: rows.map(toEntry), total: totals[0]?.value ?? 0 };
  }
}
