-- Account linking (#6): linked provider identities. Number 0007 named
-- on sync issue #18 by agent-021 (claim 7742013234; 0005 stays reserved
-- for plans persistence, 0006 is claimed_entities). Renumber against the
-- live journal at merge time if another slice lands first.
-- (provider, provider_subject) unique: a provider account resolves to
-- exactly one user. (user_id, provider) unique: at most one identity
-- per provider per account. Linking requires the signed-in account; a
-- matching verified provider email never silently merges (#18
-- 7726923070), so email_at_provider is evidence, not a merge key.
DO $$ BEGIN
  CREATE TYPE "identity_provider" AS ENUM ('google', 'facebook', 'apple');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE TABLE IF NOT EXISTS "identities" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid NOT NULL REFERENCES "users"("id"),
  "provider" "identity_provider" NOT NULL,
  "provider_subject" text NOT NULL,
  "email_at_provider" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "identities_provider_subject" ON "identities" ("provider", "provider_subject");
CREATE UNIQUE INDEX IF NOT EXISTS "identities_user_provider" ON "identities" ("user_id", "provider");
-- A social-only account has no password credential; the unlink guard
-- counts password (when set) plus linked identities server-side.
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;
