-- Slice 3 (#11): exercise catalog. Number 0004 allocated to agent-019 by
-- avuny on sync issue #18 (comment 7648615402); renumber against the live
-- journal at merge time if another slice lands 0003/0004 first.
-- Catalog rows: is_custom=false, owner_user_id NULL, catalog_version is
-- the version that last changed the row. Custom rows (Slice 4) share the
-- table with catalog_version=0 and are never touched by catalog deltas.
CREATE TABLE IF NOT EXISTS "exercises" (
  "id" uuid PRIMARY KEY,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "deleted_at" timestamp with time zone,
  "name" text NOT NULL,
  "equipment" text NOT NULL,
  "primary_muscle" text NOT NULL,
  "secondary_muscles" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "exercise_type" text NOT NULL,
  "asset_url" text,
  "is_custom" boolean NOT NULL DEFAULT false,
  "owner_user_id" uuid,
  "catalog_version" integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS "exercises_catalog_version_idx" ON "exercises" ("catalog_version");
CREATE TABLE IF NOT EXISTS "catalog_state" (
  "id" integer PRIMARY KEY CHECK ("id" = 1),
  "version" integer NOT NULL DEFAULT 0,
  "updated_at" timestamp with time zone NOT NULL
);
