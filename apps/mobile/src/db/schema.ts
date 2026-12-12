import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Local DB is source of truth. Synced tables: client UUID id + updated_at + deleted_at. */
export const localUsers = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  username: text('username'),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const localSessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => localUsers.id),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const localExercises = sqliteTable('exercises', {
  id: text('id').primaryKey(), name: text('name').notNull(), equipment: text('equipment').notNull(),
  primaryMuscle: text('primary_muscle').notNull(), secondaryMuscles: text('secondary_muscles').notNull().default('[]'),
  exerciseType: text('exercise_type').notNull().default('strength'), photoUri: text('photo_uri'),
  isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(), deletedAt: text('deleted_at'),
});
