-- Slice 2 (#10): admin-authored onboarding slides. Deactivated, never deleted,
-- so a mistake is reversible and a cached slide id still resolves.
-- Number assigned from the live journal at merge time; other slices add
-- migrations in parallel, so renumber against `dev` when merging.
CREATE TABLE IF NOT EXISTS "onboarding_slides" (
  "id" uuid PRIMARY KEY,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "deleted_at" timestamp with time zone,
  "title" text NOT NULL,
  "subtitle" text,
  "image_url" text NOT NULL,
  "image_mime_type" text NOT NULL,
  "image_byte_size" integer NOT NULL,
  "position" integer NOT NULL,
  "is_active" boolean NOT NULL DEFAULT true
);
CREATE INDEX IF NOT EXISTS "onboarding_slides_position_idx" ON "onboarding_slides" ("position");
