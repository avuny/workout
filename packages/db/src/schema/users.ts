import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * User accounts (auth domain module). Email is stored normalised
 * (trimmed/lowercased by contracts) and unique. Passwords are only ever
 * stored as PBKDF2 hashes; verification tokens only as SHA-256 hashes.
 */
export const users = pgTable('users', {
  id: uuid('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  verificationTokenHash: text('verification_token_hash'),
  verificationExpiresAt: timestamp('verification_expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});
