import type { SyncOperation, SyncPayload, SyncTable } from '@avuny/workout-contracts';
import {
  bigint,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Server sync store (Slice 8 server slice, #16; migration `0008`
 * allocated on sync issue #18 in 7747999264). One winning row per
 * (user, entity type, entity id): the payload snapshot, the server
 * timestamp that decided last-write-wins, the tombstone operation,
 * and a monotonic per-user sequence pull cursors name. Persisted
 * idempotency keys are unique per (user, key) so a retried push
 * dedupes instead of duplicating.
 *
 * Named in this slice with the in-memory repository proven by
 * tests; applying `0008` to Neon and binding the Drizzle
 * repository are the production persistence step (owner items),
 * so no durable/live sync is claimed from this schema alone.
 * `user_id` deliberately has no FK to `users` (same call as
 * `entitlement_overrides.user_id`): rows are scoped by the
 * authenticated user id the route resolved.
 */
export const syncRecords = pgTable(
  'sync_records',
  {
    userId: uuid('user_id').notNull(),
    entityType: text('entity_type').$type<SyncTable>().notNull(),
    entityId: uuid('entity_id').notNull(),
    operation: text('operation').$type<SyncOperation>().notNull(),
    payload: jsonb('payload').$type<SyncPayload>().notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    clientUpdatedAt: timestamp('client_updated_at', {
      withTimezone: true,
    }).notNull(),
    serverUpdatedAt: timestamp('server_updated_at', {
      withTimezone: true,
    }).notNull(),
    /** Monotonic per-user pull position; cursors name this. */
    seq: bigint('seq', { mode: 'number' }).notNull(),
  },
  (table) => [
    uniqueIndex('sync_records_user_entity_unique').on(
      table.userId,
      table.entityType,
      table.entityId,
    ),
    uniqueIndex('sync_records_user_seq_unique').on(table.userId, table.seq),
    index('sync_records_user_seq_idx').on(table.userId, table.seq),
  ],
);

export const syncIdempotencyKeys = pgTable(
  'sync_idempotency_keys',
  {
    userId: uuid('user_id').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('sync_idempotency_keys_user_key_unique').on(
      table.userId,
      table.idempotencyKey,
    ),
  ],
);
