import { boolean, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * Platform admin accounts (Slice 2, #10). A separate identity store from `users`
 * on purpose: the admin API never accepts a mobile user session
 * (docs/architecture.md, "separate auth boundary"). Passwords are PBKDF2 hashes
 * and admin session tokens are stored only as SHA-256 hashes, same rule as the
 * mobile sessions.
 */
export const adminUsers = pgTable('admin_users', {
  id: uuid('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const adminSessions = pgTable('admin_sessions', {
  id: uuid('id').primaryKey(),
  adminUserId: uuid('admin_user_id').notNull().references(() => adminUsers.id),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
