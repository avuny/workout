-- Slice 2 (#10): the platform admin's own auth boundary. Separate identity store
-- from "users"/"sessions" on purpose (docs/architecture.md): the admin API never
-- accepts a mobile user session. Tokens are stored only as SHA-256 hashes.
-- Number assigned from the live journal at merge time.
CREATE TABLE IF NOT EXISTS "admin_users" (
  "id" uuid PRIMARY KEY,
  "email" text NOT NULL UNIQUE,
  "password_hash" text NOT NULL,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "deleted_at" timestamp with time zone
);
CREATE TABLE IF NOT EXISTS "admin_sessions" (
  "id" uuid PRIMARY KEY,
  "admin_user_id" uuid NOT NULL REFERENCES "admin_users"("id"),
  "token_hash" text NOT NULL UNIQUE,
  "expires_at" timestamp with time zone NOT NULL,
  "revoked_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL
);
