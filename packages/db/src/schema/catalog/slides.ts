import { boolean, index, integer, pgTable, text } from 'drizzle-orm/pg-core';
import { syncColumns } from '../helpers/sync-columns';

/**
 * Onboarding slides (Slice 2, #10). Admin-authored content, deactivated rather
 * than deleted so a mistake is reversible and the mobile cache can resolve an id.
 * `position` is a full permutation maintained by the reorder call; it is not
 * unique at the column level because a reorder rewrites several rows at once.
 */
export const onboardingSlides = pgTable(
  'onboarding_slides',
  {
    ...syncColumns,
    title: text('title').notNull(),
    subtitle: text('subtitle'),
    imageUrl: text('image_url').notNull(),
    imageMimeType: text('image_mime_type').notNull(),
    imageByteSize: integer('image_byte_size').notNull(),
    position: integer('position').notNull(),
    isActive: boolean('is_active').notNull().default(true),
  },
  (table) => [index('onboarding_slides_position_idx').on(table.position)],
);
