import { z } from 'zod';
import { syncColumnsSchema } from '../common';

/** P1-S3-T1..T2 onboarding slides: authored in the platform admin app, rendered in the mobile carousel. */

/** Uploaded to the admin app and re-checked on the platform server; never trusted from the client alone. */
export const ONBOARDING_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const ONBOARDING_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const ONBOARDING_MAX_SLIDES = 10;

export const onboardingImageMimeTypeSchema = z.enum(ONBOARDING_IMAGE_MIME_TYPES);
export type OnboardingImageMimeType = z.infer<typeof onboardingImageMimeTypeSchema>;

const slideTitleSchema = z
  .string()
  .trim()
  .min(1, 'Enter a slide title.')
  .max(80, 'Keep the title under 80 characters.');
const slideSubtitleSchema = z
  .string()
  .trim()
  .max(160, 'Keep the subtitle under 160 characters.');

export const slideImageSchema = z.object({
  imageUrl: z.url(),
  imageMimeType: onboardingImageMimeTypeSchema,
  imageByteSize: z
    .number()
    .int()
    .positive()
    .max(ONBOARDING_IMAGE_MAX_BYTES, 'Images must be 2 MB or smaller.'),
});
export type SlideImage = z.infer<typeof slideImageSchema>;

/** Admin view: includes inactive slides, position and timestamps, so the editor can reorder and toggle. */
export const adminSlideSchema = syncColumnsSchema.extend({
  title: slideTitleSchema,
  subtitle: slideSubtitleSchema.nullable(),
  ...slideImageSchema.shape,
  position: z.number().int().min(0),
  isActive: z.boolean(),
});
export type AdminSlide = z.infer<typeof adminSlideSchema>;

/** Public view: only what the carousel renders. Position is the array order, not a field. */
export const publicSlideSchema = z.object({
  id: z.uuid(),
  title: slideTitleSchema,
  subtitle: slideSubtitleSchema.nullable(),
  imageUrl: z.url(),
});
export type PublicSlide = z.infer<typeof publicSlideSchema>;

/** version changes whenever the active set or its order changes; the mobile cache keys on it (ETag source). */
export const publicSlidesResponseSchema = z.object({
  version: z.string().min(1),
  slides: z.array(publicSlideSchema),
});
export type PublicSlidesResponse = z.infer<typeof publicSlidesResponseSchema>;

export const adminSlidesResponseSchema = z.object({ slides: z.array(adminSlideSchema) });
export type AdminSlidesResponse = z.infer<typeof adminSlidesResponseSchema>;

export const createSlideRequestSchema = z.object({
  title: slideTitleSchema,
  subtitle: slideSubtitleSchema.nullable().default(null),
  ...slideImageSchema.shape,
});
export type CreateSlideRequest = z.infer<typeof createSlideRequestSchema>;

export const updateSlideRequestSchema = z
  .object({
    title: slideTitleSchema.optional(),
    subtitle: slideSubtitleSchema.nullable().optional(),
    ...slideImageSchema.partial().shape,
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' });
export type UpdateSlideRequest = z.infer<typeof updateSlideRequestSchema>;

/** Full permutation of the admin's slide ids in their new order; the server rejects gaps and repeats. */
export const reorderSlidesRequestSchema = z
  .object({ slideIds: z.array(z.uuid()).min(1).max(ONBOARDING_MAX_SLIDES) })
  .refine((value) => new Set(value.slideIds).size === value.slideIds.length, {
    message: 'Each slide can appear only once.',
  });
export type ReorderSlidesRequest = z.infer<typeof reorderSlidesRequestSchema>;

export const setSlideActiveRequestSchema = z.object({ isActive: z.boolean() });
export type SetSlideActiveRequest = z.infer<typeof setSlideActiveRequestSchema>;

export const onboardingErrorCodeSchema = z.enum([
  'VALIDATION',
  'SLIDE_NOT_FOUND',
  'IMAGE_TYPE_NOT_ALLOWED',
  'IMAGE_TOO_LARGE',
  'SLIDE_ORDER_INVALID',
  'SLIDE_LIMIT_REACHED',
]);
export type OnboardingErrorCode = z.infer<typeof onboardingErrorCodeSchema>;

/** Localised, user-facing onboarding errors. Single source: contracts. */
export const onboardingErrorMessages: Record<OnboardingErrorCode, { en: string; ar: string }> = {
  VALIDATION: {
    en: 'Check the slide fields and try again.',
    ar: 'تحقق من حقول الشريحة وحاول مرة أخرى.',
  },
  SLIDE_NOT_FOUND: {
    en: 'That slide no longer exists. Reload and try again.',
    ar: 'هذه الشريحة لم تعد موجودة. أعد التحميل وحاول مرة أخرى.',
  },
  IMAGE_TYPE_NOT_ALLOWED: {
    en: 'Use a PNG, JPEG or WebP image.',
    ar: 'استخدم صورة PNG أو JPEG أو WebP.',
  },
  IMAGE_TOO_LARGE: {
    en: 'Images must be 2 MB or smaller.',
    ar: 'يجب ألا يتجاوز حجم الصورة 2 ميجابايت.',
  },
  SLIDE_ORDER_INVALID: {
    en: 'The new order must include every slide exactly once.',
    ar: 'يجب أن يتضمن الترتيب الجديد كل شريحة مرة واحدة فقط.',
  },
  SLIDE_LIMIT_REACHED: {
    en: 'You can have up to 10 onboarding slides.',
    ar: 'يمكنك إضافة 10 شرائح تعريفية كحد أقصى.',
  },
};
