import { boolean, integer, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { syncColumns } from '../helpers/sync-columns';
export const exercises = pgTable('exercises', {
  ...syncColumns,
  name: text('name').notNull(), equipment: text('equipment').notNull(),
  primaryMuscle: text('primary_muscle').notNull(),
  secondaryMuscles: jsonb('secondary_muscles').notNull().default([]),
  exerciseType: text('exercise_type').notNull(), assetUrl: text('asset_url'),
  isCustom: boolean('is_custom').notNull().default(false), ownerUserId: uuid('owner_user_id'),
  // Catalog version that last changed this row; 0 for custom rows (Slice 3, #11).
  catalogVersion: integer('catalog_version').notNull().default(0),
});
