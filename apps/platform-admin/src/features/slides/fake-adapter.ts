import {
  ONBOARDING_IMAGE_MAX_BYTES,
  ONBOARDING_MAX_SLIDES,
  createSlideRequestSchema,
  onboardingErrorMessages,
  onboardingImageMimeTypeSchema,
  reorderSlidesRequestSchema,
  updateSlideRequestSchema,
  type AdminSlide,
  type CreateSlideRequest,
  type SlideImage,
  type UpdateSlideRequest,
} from '@avuny/workout-contracts';
import { SlideAdminError, type SlideAdminApi, type SlideImageFile } from './api';

const now = (): string => new Date().toISOString();
const newId = (): string => crypto.randomUUID();

/**
 * In-memory adapter used by the admin screens until apps/platform-server has an
 * admin auth boundary. It applies the same contract schemas and the same rules
 * the server will, so the screens are exercised against real behaviour rather
 * than a stub that always succeeds.
 */
export function createFakeSlideAdminApi(seed: AdminSlide[] = []): SlideAdminApi {
  let slides: AdminSlide[] = seed.map((slide) => ({ ...slide }));

  const byPosition = (): AdminSlide[] =>
    [...slides].sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));

  const find = (id: string): AdminSlide => {
    const slide = slides.find((candidate) => candidate.id === id);
    if (!slide) {
      throw new SlideAdminError('SLIDE_NOT_FOUND', onboardingErrorMessages.SLIDE_NOT_FOUND.en);
    }
    return slide;
  };

  return {
    async list() {
      return byPosition();
    },

    async create(input: CreateSlideRequest) {
      const parsed = createSlideRequestSchema.safeParse(input);
      if (!parsed.success) {
        throw new SlideAdminError(
          'VALIDATION',
          parsed.error.issues[0]?.message ?? onboardingErrorMessages.VALIDATION.en,
        );
      }
      if (slides.length >= ONBOARDING_MAX_SLIDES) {
        throw new SlideAdminError(
          'SLIDE_LIMIT_REACHED',
          onboardingErrorMessages.SLIDE_LIMIT_REACHED.en,
        );
      }
      const at = now();
      const created: AdminSlide = {
        id: newId(),
        title: parsed.data.title,
        subtitle: parsed.data.subtitle,
        imageUrl: parsed.data.imageUrl,
        imageMimeType: parsed.data.imageMimeType,
        imageByteSize: parsed.data.imageByteSize,
        position: slides.length === 0 ? 0 : Math.max(...slides.map((slide) => slide.position)) + 1,
        isActive: true,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
      };
      slides = [...slides, created];
      return created;
    },

    async update(id: string, input: UpdateSlideRequest) {
      const parsed = updateSlideRequestSchema.safeParse(input);
      if (!parsed.success) {
        throw new SlideAdminError(
          'VALIDATION',
          parsed.error.issues[0]?.message ?? onboardingErrorMessages.VALIDATION.en,
        );
      }
      const existing = find(id);
      const updated: AdminSlide = { ...existing, ...parsed.data, updatedAt: now() };
      slides = slides.map((slide) => (slide.id === id ? updated : slide));
      return updated;
    },

    async setActive(id: string, isActive: boolean) {
      const existing = find(id);
      const updated: AdminSlide = { ...existing, isActive, updatedAt: now() };
      slides = slides.map((slide) => (slide.id === id ? updated : slide));
      return updated;
    },

    async reorder(slideIds: string[]) {
      const parsed = reorderSlidesRequestSchema.safeParse({ slideIds });
      if (!parsed.success) {
        throw new SlideAdminError(
          'SLIDE_ORDER_INVALID',
          parsed.error.issues[0]?.message ?? onboardingErrorMessages.SLIDE_ORDER_INVALID.en,
        );
      }
      const currentIds = slides.map((slide) => slide.id).sort();
      const requestedIds = [...parsed.data.slideIds].sort();
      const sameSet =
        currentIds.length === requestedIds.length &&
        currentIds.every((value, index) => value === requestedIds[index]);
      if (!sameSet) {
        throw new SlideAdminError(
          'SLIDE_ORDER_INVALID',
          onboardingErrorMessages.SLIDE_ORDER_INVALID.en,
        );
      }
      const at = now();
      slides = parsed.data.slideIds.map((id, position) => ({ ...find(id), position, updatedAt: at }));
      return byPosition();
    },

    async uploadImage(file: SlideImageFile): Promise<SlideImage> {
      const mime = onboardingImageMimeTypeSchema.safeParse(file.type);
      if (!mime.success) {
        throw new SlideAdminError(
          'IMAGE_TYPE_NOT_ALLOWED',
          onboardingErrorMessages.IMAGE_TYPE_NOT_ALLOWED.en,
        );
      }
      if (file.size <= 0 || file.size > ONBOARDING_IMAGE_MAX_BYTES) {
        throw new SlideAdminError('IMAGE_TOO_LARGE', onboardingErrorMessages.IMAGE_TOO_LARGE.en);
      }
      // The real adapter PUTs the bytes to the platform server, which re-validates
      // type and size before storing them and returns the stored image's URL.
      return {
        imageUrl: `memory://slides/${newId()}`,
        imageMimeType: mime.data,
        imageByteSize: file.size,
      };
    },
  };
}
