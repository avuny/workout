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

/** Slice 5 workout logging + history (migration v5, #13). */
export const localWorkouts = sqliteTable('workouts', {
  id: text('id').primaryKey(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  ownerUserId: text('owner_user_id'),
  sourceTemplateId: text('source_template_id'),
  title: text('title'),
  notes: text('notes'),
  status: text('status').notNull(),
  startedAt: text('started_at').notNull(),
  finishedAt: text('finished_at'),
  restEndsAt: text('rest_ends_at'),
  restDurationSeconds: integer('rest_duration_seconds'),
});

export const localWorkoutExercises = sqliteTable('workout_exercises', {
  id: text('id').primaryKey(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  workoutId: text('workout_id').notNull().references(() => localWorkouts.id),
  exerciseId: text('exercise_id').notNull(),
  position: integer('position').notNull(),
  restSeconds: integer('rest_seconds').notNull().default(120),
  notes: text('notes'),
});

export const localWorkoutSets = sqliteTable('workout_sets', {
  id: text('id').primaryKey(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  workoutExerciseId: text('workout_exercise_id').notNull()
    .references(() => localWorkoutExercises.id),
  position: integer('position').notNull(),
  weightKg: real('weight_kg'),
  reps: integer('reps'),
  durationSeconds: integer('duration_seconds'),
  distanceMeters: real('distance_meters'),
  completedAt: text('completed_at'),
});

/** Local-only settings (never synced), e.g. kg/lb display unit. */
export const localSettings = sqliteTable('local_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

/**
 * Exercises catalog + offline list (Slice 3, #11; migration v4).
 * Catalog rows (is_custom = 0) are replaced by catalog deltas and
 * never overwrite custom rows; custom rows carry owner_user_id.
 * secondary_muscles is a JSON array of muscle enum values.
 */
export const localExercises = sqliteTable('exercises', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  equipment: text('equipment').notNull(),
  primaryMuscle: text('primary_muscle').notNull(),
  secondaryMuscles: text('secondary_muscles').notNull().default('[]'),
  exerciseType: text('exercise_type').notNull(),
  assetUrl: text('asset_url'),
  isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
  ownerUserId: text('owner_user_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  catalogVersion: integer('catalog_version').notNull().default(0),
});

/** Singleton row (id = 1): highest catalog version applied locally. */
export const localCatalogState = sqliteTable('catalog_state', {
  id: integer('id').primaryKey(),
  version: integer('version').notNull().default(0),
  updatedAt: text('updated_at').notNull(),
});

export const localExerciseRecents = sqliteTable('exercise_recents', {
  exerciseId: text('exercise_id').primaryKey().references(() => localExercises.id),
  viewedAt: text('viewed_at').notNull(),
});

/** On-disk image cache metadata; LRU eviction by last_accessed_at. */
export const localExerciseImageCache = sqliteTable('exercise_image_cache', {
  exerciseId: text('exercise_id').primaryKey().references(() => localExercises.id),
  assetUrl: text('asset_url').notNull(),
  localUri: text('local_uri').notNull(),
  byteSize: integer('byte_size').notNull(),
  lastAccessedAt: text('last_accessed_at').notNull(),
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
