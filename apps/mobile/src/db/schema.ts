import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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

/**
 * Workout templates (Slice 6, #14; migration v6). A template is one
 * reusable session in the Workout tab Quick start (My Templates,
 * Example Templates); "routine" is the future programme module.
 * Template exercises reference `exercises.id` only (agent-019's
 * confirmed shape, migration v4); example rows are read-only and
 * never count toward the `max-templates` entitlement limit.
 */
export const localWorkoutTemplates = sqliteTable('workout_templates', {
  id: text('id').primaryKey(),
  ownerUserId: text('owner_user_id'),
  isExample: integer('is_example', { mode: 'boolean' }).notNull().default(false),
  title: text('title').notNull(),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const localWorkoutTemplateExercises = sqliteTable('workout_template_exercises', {
  id: text('id').primaryKey(),
  templateId: text('template_id').notNull().references(() => localWorkoutTemplates.id),
  // References exercises(id) from migration v4 (agent-019); that
  // table lands on dev ahead of v6, so no Drizzle reference here yet.
  exerciseId: text('exercise_id').notNull(),
  position: integer('position').notNull(),
  restSeconds: integer('rest_seconds').notNull(),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const localWorkoutTemplateSets = sqliteTable('workout_template_sets', {
  id: text('id').primaryKey(),
  templateExerciseId: text('template_exercise_id').notNull().references(() => localWorkoutTemplateExercises.id),
  position: integer('position').notNull(),
  weightKg: real('weight_kg'),
  reps: integer('reps'),
  durationSeconds: integer('duration_seconds'),
  distanceMeters: real('distance_meters'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

/**
 * Small key/value store for cached server payloads that are not user data and
 * do not sync (Slice 2, #10). The onboarding carousel lives here so a relaunch
 * shows the last published slides before the network answers.
 */
export const localCacheEntries = sqliteTable('cache_entries', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
});
