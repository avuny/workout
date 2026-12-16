import type { Feature, LimitOverrides, Limits } from '@avuny/workout-contracts';
import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { syncColumns } from '../helpers/sync-columns';

/**
 * Plans / per-user overrides / shared config version (Slice 7, #15;
 * server migration `0005`, allocated to agent-019 on sync issue #18).
 *
 * `plans` and `entitlement_overrides` are platform-admin data read by
 * both composition roots: platform-server writes them, apps/server
 * resolves `GET /entitlements` from them. `entitlements_config` is the
 * singleton row whose `version` bumps on every plan/override mutation
 * and doubles as the client cache key (ETag) — one counter shared by
 * both servers, replacing the three store-local counters the in-memory
 * seeds carried.
 *
 * Slugs are unique across all rows including deactivated ones (the
 * service refuses reuse), and a partial unique index keeps exactly one
 * default plan even if a writer bypasses the service. Deleting is
 * deactivation plus the sync tombstone, never a hard delete.
 *
 * `entitlement_overrides.user_id` deliberately has no FK to `users`
 * (same call as `exercises.owner_user_id`): the admin grants by user
 * id, and a grant for an id with no account simply never resolves.
 * `plan_id` does reference `plans`, which the service already
 * validates as existing and active before granting.
 */
export const plans = pgTable(
  'plans',
  {
    ...syncColumns,
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    isDefault: boolean('is_default').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    features: jsonb('features').$type<Feature[]>().notNull().default([]),
    limits: jsonb('limits').$type<Limits>().notNull(),
  },
  (table) => [
    uniqueIndex('plans_slug_unique').on(table.slug),
    uniqueIndex('plans_one_default').on(table.isDefault).where(sql`${table.isDefault}`),
  ],
);

export const entitlementOverrides = pgTable(
  'entitlement_overrides',
  {
    ...syncColumns,
    userId: uuid('user_id').notNull(),
    planId: uuid('plan_id').references(() => plans.id),
    limitOverrides: jsonb('limit_overrides').$type<LimitOverrides>().notNull().default({}),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [index('entitlement_overrides_user_idx').on(table.userId)],
);

/** Singleton (`id = 1`): the shared entitlements config version. */
export const entitlementsConfig = pgTable(
  'entitlements_config',
  {
    id: integer('id').primaryKey(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  // Singleton guard, matching migration 0005's CHECK ("id" = 1).
  (table) => [check('entitlements_config_id_check', sql`${table.id} = 1`)],
);
