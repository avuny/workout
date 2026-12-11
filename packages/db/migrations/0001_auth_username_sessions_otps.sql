-- Slice 1 Codex fixes + OTP: username sign-in, sessions, email OTP challenges.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" text;
UPDATE "users" SET "username" = split_part("email", '@', 1) WHERE "username" IS NULL;
ALTER TABLE "users" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "users_username_unique" ON "users" ("username");
ALTER TABLE "users" DROP COLUMN IF EXISTS "verification_token_hash";
ALTER TABLE "users" DROP COLUMN IF EXISTS "verification_expires_at";

CREATE TABLE IF NOT EXISTS "sessions" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid NOT NULL REFERENCES "users"("id"),
  "token_hash" text NOT NULL UNIQUE,
  "expires_at" timestamp with time zone NOT NULL,
  "revoked_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL
);

DO $$ BEGIN
  CREATE TYPE "otp_purpose" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "otps" (
  "id" uuid PRIMARY KEY,
  "purpose" "otp_purpose" NOT NULL,
  "identifier" text NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id"),
  "otp_hash" text NOT NULL,
  "attempts" integer NOT NULL DEFAULT 0,
  "expires_at" timestamp with time zone NOT NULL,
  "verified_at" timestamp with time zone,
  "consumed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL
);
CREATE INDEX IF NOT EXISTS "otps_identifier_purpose_created_at_idx"
  ON "otps" ("identifier", "purpose", "created_at");
