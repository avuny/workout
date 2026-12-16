-- #27 gap 7: durable admin audit trail. Number 0009 proposed to
-- avuny/agent-011 on sync issue #18 (comment 7757026240) as the
-- proposed default; renumber before merge if the allocation differs.
-- One append-only row per successful admin mutation, mirroring the
-- AuditEntry contract. seq is insertion order for newest-first reads
-- inside one millisecond; it never leaves the repository.
-- actor_admin_id has no FK to admin_users (same call as
-- entitlement_overrides.user_id): admin auth still binds in-memory in
-- dev/test, so a seeded admin may have no row here and an audit write
-- must not fail on that. resource_id spans several tables, no FK.
CREATE TABLE IF NOT EXISTS "admin_audit_entries" (
  "id" uuid PRIMARY KEY,
  "seq" bigint GENERATED ALWAYS AS IDENTITY,
  "at" timestamp with time zone NOT NULL,
  "actor_admin_id" uuid NOT NULL,
  "action" text NOT NULL CHECK ("action" IN ('create', 'update', 'delete')),
  "method" text NOT NULL CHECK ("method" IN ('POST', 'PATCH', 'DELETE')),
  "path" text NOT NULL,
  "resource" text NOT NULL,
  "resource_id" uuid
);
CREATE INDEX IF NOT EXISTS "admin_audit_entries_seq_idx" ON "admin_audit_entries" ("seq");
