import { sql } from 'drizzle-orm';
import { bigint, check, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * Admin audit trail (#27 gap 7; server migration `0009`, proposed on
 * sync issue #18 in comment 7757026240 — renumber before merge if the
 * allocation differs). One row per successful admin mutation, mirroring
 * the `AuditEntry` contract; the trail is append-only and no route
 * updates or deletes a row.
 *
 * `seq` is the insertion order the read sorts by: two mutations in the
 * same millisecond still list newest-first in the order they landed,
 * which `at` alone cannot promise. It is storage-internal and never
 * leaves the repository.
 *
 * `actor_admin_id` deliberately has no FK to `admin_users` (same call
 * as `entitlement_overrides.user_id`): admin auth still binds its
 * in-memory store in dev/test, so a seeded admin id may have no row
 * here, and an audit write must not fail on that. `resource_id` is the
 * touched record's id across several tables, so it cannot FK either.
 */
export const adminAuditEntries = pgTable(
  'admin_audit_entries',
  {
    id: uuid('id').primaryKey(),
    seq: bigint('seq', { mode: 'number' }).generatedAlwaysAsIdentity(),
    at: timestamp('at', { withTimezone: true }).notNull(),
    actorAdminId: uuid('actor_admin_id').notNull(),
    action: text('action').notNull(),
    method: text('method').notNull(),
    path: text('path').notNull(),
    resource: text('resource').notNull(),
    resourceId: uuid('resource_id'),
  },
  (table) => [
    index('admin_audit_entries_seq_idx').on(table.seq),
    check(
      'admin_audit_entries_action_check',
      sql`${table.action} IN ('create', 'update', 'delete')`,
    ),
    check(
      'admin_audit_entries_method_check',
      sql`${table.method} IN ('POST', 'PATCH', 'DELETE')`,
    ),
  ],
);
