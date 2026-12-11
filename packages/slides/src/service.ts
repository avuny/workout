import {
  ONBOARDING_MAX_SLIDES,
  createSlideRequestSchema,
  onboardingErrorMessages,
  reorderSlidesRequestSchema,
  setSlideActiveRequestSchema,
  updateSlideRequestSchema,
  type AdminSlide,
  type AdminSlidesResponse,
  type OnboardingErrorCode,
  type PublicSlide,
  type PublicSlidesResponse,
} from '@avuny/workout-contracts';
import type { SlideRecord, SlideRepository } from './repository';
import { validateSlideImage, type SlideImageStorage, type SlideImageUpload, type StoredSlideImage } from './storage';

/** Domain-tier service for onboarding slides: rules live here, not in routes. */
export class SlideServiceError extends Error {
  constructor(
    readonly code: OnboardingErrorCode,
    readonly status: 400 | 404 | 409,
    message?: string,
  ) {
    super(message ?? onboardingErrorMessages[code].en);
  }
}

export interface SlideService {
  /** Published carousel: active slides in order, with a version the cache keys on. */
  listPublic(): Promise<PublicSlidesResponse>;
  listAdmin(): Promise<AdminSlidesResponse>;
  createSlide(input: unknown): Promise<AdminSlide>;
  updateSlide(id: string, input: unknown): Promise<AdminSlide>;
  setActive(id: string, input: unknown): Promise<AdminSlide>;
  reorder(input: unknown): Promise<AdminSlidesResponse>;
  uploadImage(upload: SlideImageUpload): Promise<StoredSlideImage>;
}

function toAdminSlide(row: SlideRecord): AdminSlide {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    imageUrl: row.imageUrl,
    imageMimeType: row.imageMimeType,
    imageByteSize: row.imageByteSize,
    position: row.position,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

/**
 * Cache version: a hash of exactly what the carousel would receive, so it changes
 * when a slide is added, edited, reordered or activated, and does not change on a
 * mutation that leaves the published set alone. Two mutations in the same
 * millisecond cannot collide the way a timestamp-based version would.
 */
async function versionOf(slides: PublicSlide[]): Promise<string> {
  const payload = JSON.stringify(slides.map((slide) => [slide.id, slide.title, slide.subtitle, slide.imageUrl]));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  return [...new Uint8Array(digest)]
    .slice(0, 8)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function createSlideService(deps: {
  repository: SlideRepository;
  storage: SlideImageStorage;
  now?: () => Date;
  newId?: () => string;
}): SlideService {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const stamp = (): string => now().toISOString();

  return {
    async listPublic(): Promise<PublicSlidesResponse> {
      const rows = await deps.repository.list();
      const slides = rows
        .filter((row) => row.isActive)
        .map((row) => ({ id: row.id, title: row.title, subtitle: row.subtitle, imageUrl: row.imageUrl }));
      return { version: await versionOf(slides), slides };
    },

    async listAdmin(): Promise<AdminSlidesResponse> {
      const rows = await deps.repository.list();
      return { slides: rows.map(toAdminSlide) };
    },

    async createSlide(input: unknown): Promise<AdminSlide> {
      const parsed = createSlideRequestSchema.safeParse(input);
      if (!parsed.success) throw new SlideServiceError('VALIDATION', 400);
      const rows = await deps.repository.list();
      if (rows.length >= ONBOARDING_MAX_SLIDES) throw new SlideServiceError('SLIDE_LIMIT_REACHED', 409);
      const at = stamp();
      const row: SlideRecord = {
        id: newId(),
        title: parsed.data.title,
        subtitle: parsed.data.subtitle,
        imageUrl: parsed.data.imageUrl,
        imageMimeType: parsed.data.imageMimeType,
        imageByteSize: parsed.data.imageByteSize,
        position: rows.length === 0 ? 0 : Math.max(...rows.map((r) => r.position)) + 1,
        isActive: true,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
      };
      return toAdminSlide(await deps.repository.insert(row));
    },

    async updateSlide(id: string, input: unknown): Promise<AdminSlide> {
      const parsed = updateSlideRequestSchema.safeParse(input);
      if (!parsed.success) throw new SlideServiceError('VALIDATION', 400);
      const updated = await deps.repository.update(id, parsed.data, stamp());
      if (!updated) throw new SlideServiceError('SLIDE_NOT_FOUND', 404);
      return toAdminSlide(updated);
    },

    async setActive(id: string, input: unknown): Promise<AdminSlide> {
      const parsed = setSlideActiveRequestSchema.safeParse(input);
      if (!parsed.success) throw new SlideServiceError('VALIDATION', 400);
      const updated = await deps.repository.update(id, { isActive: parsed.data.isActive }, stamp());
      if (!updated) throw new SlideServiceError('SLIDE_NOT_FOUND', 404);
      return toAdminSlide(updated);
    },

    async reorder(input: unknown): Promise<AdminSlidesResponse> {
      const parsed = reorderSlidesRequestSchema.safeParse(input);
      if (!parsed.success) throw new SlideServiceError('VALIDATION', 400);
      const rows = await deps.repository.list();
      const currentIds = rows.map((row) => row.id).sort();
      const requestedIds = [...parsed.data.slideIds].sort();
      const sameSet =
        currentIds.length === requestedIds.length &&
        currentIds.every((id, index) => id === requestedIds[index]);
      if (!sameSet) throw new SlideServiceError('SLIDE_ORDER_INVALID', 409);
      await deps.repository.reorder(parsed.data.slideIds, stamp());
      return { slides: (await deps.repository.list()).map(toAdminSlide) };
    },

    async uploadImage(upload: SlideImageUpload): Promise<StoredSlideImage> {
      const validation = validateSlideImage(upload);
      if (!validation.ok) {
        throw new SlideServiceError(validation.code, 400);
      }
      return deps.storage.put(upload);
    },
  };
}
