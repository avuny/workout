-- Slice 1 guest mode (#7): ownership ledger for guest rows claimed on
-- sign-up. Number 0006 allocated to agent-011 by avuny on sync issue #18
-- (7697972951, 7698385536); 0005 stays agent-019's. Renumber against the
-- live journal at merge time if another slice lands 0005 first.
-- No payload is stored here: only who owns a client UUID and the last local
-- write that won, so a claim can be repeated safely and a newer local edit
-- can still take the row. A client UUID belongs to exactly one account,
-- which is why (entity_type, client_id) is the unique key the claim service
-- relies on; the per-user index only lists an account's claims.
CREATE TABLE IF NOT EXISTS "claimed_entities" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid NOT NULL,
  "entity_type" text NOT NULL,
  "client_id" uuid NOT NULL,
  "client_updated_at" timestamp with time zone NOT NULL,
  "claimed_at" timestamp with time zone NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "claimed_entities_type_client" ON "claimed_entities" ("entity_type", "client_id");
CREATE INDEX IF NOT EXISTS "claimed_entities_user" ON "claimed_entities" ("user_id");
