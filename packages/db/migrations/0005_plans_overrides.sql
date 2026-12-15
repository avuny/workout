-- Slice 7 (#15 slice 6): plans, per-user entitlement overrides and the
-- shared entitlements config version. Number 0005 reserved for Plans
-- and allocated to agent-019 (sync issue #18; scope #15 comment
-- 7745845985, confirmed #18 comment 7745894637). Platform-server
-- writes these rows; apps/server resolves GET /entitlements from the
-- same tables, and entitlements_config.version bumps on every
-- plan/override mutation as the client cache key (ETag).
-- Deleting a plan/override is deactivation/revoke plus the sync
-- tombstone, never a hard delete. Slugs are unique across all rows;
-- the partial unique index keeps exactly one default plan.
-- entitlement_overrides.user_id has no FK to users (same call as
-- exercises.owner_user_id): a grant for an id with no account simply
-- never resolves. plan_id references plans.
CREATE TABLE IF NOT EXISTS "plans" (
  "id" uuid PRIMARY KEY,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "deleted_at" timestamp with time zone,
  "slug" text NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "is_default" boolean NOT NULL DEFAULT false,
  "is_active" boolean NOT NULL DEFAULT true,
  "sort_order" integer NOT NULL DEFAULT 0,
  "features" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "limits" jsonb NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "plans_slug_unique" ON "plans" ("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "plans_one_default" ON "plans" ("is_default") WHERE "is_default";
CREATE TABLE IF NOT EXISTS "entitlement_overrides" (
  "id" uuid PRIMARY KEY,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "deleted_at" timestamp with time zone,
  "user_id" uuid NOT NULL,
  "plan_id" uuid REFERENCES "plans"("id"),
  "limit_overrides" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "expires_at" timestamp with time zone NOT NULL,
  "revoked_at" timestamp with time zone
);
CREATE INDEX IF NOT EXISTS "entitlement_overrides_user_idx" ON "entitlement_overrides" ("user_id");
CREATE TABLE IF NOT EXISTS "entitlements_config" (
  "id" integer PRIMARY KEY CHECK ("id" = 1),
  "version" integer NOT NULL DEFAULT 1,
  "updated_at" timestamp with time zone NOT NULL
);
-- Editable seed defaults (Free capped, Pro unlimited: null = unlimited),
-- identical to PLAN_SEED in src/plans-repository.ts. ON CONFLICT DO
-- NOTHING so re-running this file never overwrites an admin edit.
INSERT INTO "plans" (
  "id", "created_at", "updated_at", "deleted_at", "slug", "name",
  "description", "is_default", "is_active", "sort_order", "features", "limits"
) VALUES
  (
    '00000000-0000-4000-8000-000000000001',
    '2026-12-15T00:00:00.000Z', '2026-12-15T00:00:00.000Z', NULL,
    'free', 'Free', NULL, true, true, 0, '[]'::jsonb,
    '{"max-templates": 3, "max-exercises-per-workout": 10, "max-custom-exercises": 5}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000002',
    '2026-12-15T00:00:00.000Z', '2026-12-15T00:00:00.000Z', NULL,
    'pro', 'Pro', NULL, false, true, 1,
    '["sync", "charts", "ai-plan"]'::jsonb,
    '{"max-templates": null, "max-exercises-per-workout": null, "max-custom-exercises": null}'::jsonb
  )
ON CONFLICT DO NOTHING;
INSERT INTO "entitlements_config" ("id", "version", "updated_at")
VALUES (1, 1, '2026-12-15T00:00:00.000Z')
ON CONFLICT DO NOTHING;
