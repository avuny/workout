import { integer, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * User accounts (auth domain module). Email and username are stored
 * normalised (contracts) and unique. Passwords only as PBKDF2 hashes;
 * session tokens and OTP codes only as hashes. `password_hash` is
 * nullable: a social-only account (#4/#6) has no password credential,
 * which is what makes the last-sign-in-method unlink guard real.
 */
export const users = pgTable('users', {
  id: uuid('id').primaryKey(),
  email: text('email').notNull().unique(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash'),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const otpPurposeEnum = pgEnum('otp_purpose', ['EMAIL_VERIFICATION', 'PASSWORD_RESET']);

/** Adapted from books otps: only HMAC(challengeId:code) stored, attempts capped. */
export const otps = pgTable('otps', {
  id: uuid('id').primaryKey(), // challengeId
  purpose: otpPurposeEnum('purpose').notNull(),
  identifier: text('identifier').notNull(),
  userId: uuid('user_id').notNull().references(() => users.id),
  otpHash: text('otp_hash').notNull(),
  attempts: integer('attempts').notNull().default(0),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
