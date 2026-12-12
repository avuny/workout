import { describe, expect, it } from 'vitest';
import {
  ONBOARDING_IMAGE_MAX_BYTES,
  createSlideRequestSchema,
  onboardingErrorCodeSchema,
  onboardingErrorMessages,
  publicSlideSchema,
  publicSlidesResponseSchema,
  reorderSlidesRequestSchema,
  updateSlideRequestSchema,
} from './onboarding';

const image = {
  imageUrl: 'https://cdn.example.com/slides/welcome.webp',
  imageMimeType: 'image/webp' as const,
  imageByteSize: 240_000,
};

describe('onboarding slide contracts', () => {
  it('accepts a complete slide create payload and defaults the subtitle', () => {
    const parsed = createSlideRequestSchema.parse({ title: 'Train anywhere', ...image });
    expect(parsed.subtitle).toBeNull();
  });

  it('rejects an empty title and an oversized image', () => {
    expect(createSlideRequestSchema.safeParse({ title: '   ', ...image }).success).toBe(false);
    expect(
      createSlideRequestSchema.safeParse({
        title: 'Train anywhere',
        ...image,
        imageByteSize: ONBOARDING_IMAGE_MAX_BYTES + 1,
      }).success,
    ).toBe(false);
  });

  it('rejects an image type outside the allowed list', () => {
    expect(
      createSlideRequestSchema.safeParse({ title: 'Train anywhere', ...image, imageMimeType: 'image/gif' })
        .success,
    ).toBe(false);
  });

  it('rejects an empty update', () => {
    expect(updateSlideRequestSchema.safeParse({}).success).toBe(false);
    expect(updateSlideRequestSchema.safeParse({ isActive: true }).success).toBe(false);
    expect(updateSlideRequestSchema.safeParse({ title: 'New title' }).success).toBe(true);
  });

  it('rejects a reorder with a repeated slide', () => {
    const id = '4f6f2b0e-1f0b-4b7c-9a53-4c0f0b0f1a11';
    expect(reorderSlidesRequestSchema.safeParse({ slideIds: [id, id] }).success).toBe(false);
    expect(reorderSlidesRequestSchema.safeParse({ slideIds: [id] }).success).toBe(true);
  });

  it('keeps admin-only fields out of the public slide shape', () => {
    const parsed = publicSlideSchema.parse({
      id: '4f6f2b0e-1f0b-4b7c-9a53-4c0f0b0f1a11',
      title: 'Train anywhere',
      subtitle: null,
      imageUrl: image.imageUrl,
    });
    expect(parsed).not.toHaveProperty('isActive');
    expect(parsed).not.toHaveProperty('position');
  });

  it('requires a cache version on the public response', () => {
    expect(publicSlidesResponseSchema.safeParse({ slides: [] }).success).toBe(false);
    expect(publicSlidesResponseSchema.safeParse({ version: '7', slides: [] }).success).toBe(true);
  });

  it('has an English and Arabic message for every error code', () => {
    for (const code of onboardingErrorCodeSchema.options) {
      expect(onboardingErrorMessages[code].en.length).toBeGreaterThan(0);
      expect(onboardingErrorMessages[code].ar.length).toBeGreaterThan(0);
    }
  });
});
