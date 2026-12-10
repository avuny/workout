import { timestamp, uuid } from 'drizzle-orm/pg-core';
/** Client-generated UUID + soft-delete sync columns for every synced table. */
export const syncColumns = {
  id: uuid('id').primaryKey(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
};
