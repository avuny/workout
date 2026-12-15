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
  exerciseId: text('exercise_id').notNull().references(() => localExercises.id),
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
  exerciseId: text('exercise_id').notNull().references(() => localExercises.id),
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

/**
 * Saved accounts (#26, migration v7): the identity of a previously used
 * account, so the sign-in screen can offer it as one tap. No token or
 * password lives here; sign-out still revokes the session and clears the
 * token, so switching accounts means signing in.
 */
export const localSavedAccounts = sqliteTable('saved_accounts', {
  userId: text('user_id').primaryKey(),
  email: text('email').notNull(),
  username: text('username'),
  lastUsedAt: text('last_used_at').notNull(),
});

/**
 * Sync foundation (#16, migration v8): durable outbox captured by
 * SQLite triggers on every synced-table write, plus the single-row
 * sync state (remote-apply echo guard, pull cursor reserved).
 * Foundation only — nothing is sent until the push/pull slices land
 * behind the entitlement gate.
 */
export const localSyncOutbox = sqliteTable('sync_outbox', {
  seq: integer('seq').primaryKey({ autoIncrement: true }),
  id: text('id').notNull().unique(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  operation: text('operation').notNull(),
  payload: text('payload').notNull(),
  ownerUserId: text('owner_user_id'),
  createdAt: text('created_at').notNull(),
  attempts: integer('attempts').notNull().default(0),
  lastError: text('last_error'),
  ackedAt: text('acked_at'),
});

export const localSyncState = sqliteTable('sync_state', {
  id: integer('id').primaryKey(),
  applyingRemote: integer('applying_remote', { mode: 'boolean' }).notNull().default(false),
  pullCursor: text('pull_cursor'),
  updatedAt: text('updated_at').notNull(),
});
