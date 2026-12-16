import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

/**
 * Ownership ledger for guest rows claimed on sign-up (#7). One row per claimed
 * client UUID: no payload is stored here, only who owns it and the last local
 * write that won, so a claim can be repeated safely and a newer local edit can
 * still take the row.
 */
export const claimedEntities = pgTable(
  'claimed_entities',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    entityType: text('entity_type').notNull(),
    clientId: uuid('client_id').notNull(),
    clientUpdatedAt: timestamp('client_updated_at', { withTimezone: true }).notNull(),
    claimedAt: timestamp('claimed_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    // The claim service relies on one owner per (type, clientId): a client UUID
    // belongs to exactly one account, so that pair is the unique key and the
    // per-user index is only for listing an account's claims.
    uniqueIndex('claimed_entities_type_client').on(t.entityType, t.clientId),
    index('claimed_entities_user').on(t.userId),
  ],
);
