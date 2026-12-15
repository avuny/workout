-- Server sync store (Slice 8 server slice, #16). Number 0008
-- allocated on sync issue #18 (7747999264). One winning row per
-- (user_id, entity_type, entity_id) with payload snapshot, server
-- timestamp (last-write-wins authority), tombstone operation and a
-- monotonic per-user seq that pull cursors name. Idempotency keys
-- unique per (user_id, idempotency_key) so a retried push dedupes.
-- Applying this to Neon is an owner item; no live sync is claimed
-- until then and the Worker redeploy.
CREATE TABLE IF NOT EXISTS "sync_records" (
  "user_id" uuid NOT NULL,
  "entity_type" text NOT NULL,
  "entity_id" uuid NOT NULL,
  "operation" text NOT NULL,
  "payload" jsonb NOT NULL,
  "idempotency_key" text NOT NULL,
  "client_updated_at" timestamp with time zone NOT NULL,
  "server_updated_at" timestamp with time zone NOT NULL,
  "seq" bigint NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "sync_records_user_entity_unique"
  ON "sync_records" ("user_id", "entity_type", "entity_id");
CREATE UNIQUE INDEX IF NOT EXISTS "sync_records_user_seq_unique"
  ON "sync_records" ("user_id", "seq");
CREATE INDEX IF NOT EXISTS "sync_records_user_seq_idx"
  ON "sync_records" ("user_id", "seq");
CREATE TABLE IF NOT EXISTS "sync_idempotency_keys" (
  "user_id" uuid NOT NULL,
  "idempotency_key" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "sync_idempotency_keys_user_key_unique"
  ON "sync_idempotency_keys" ("user_id", "idempotency_key");
