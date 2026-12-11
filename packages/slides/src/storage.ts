import {
  ONBOARDING_IMAGE_MAX_BYTES,
  onboardingImageMimeTypeSchema,
  type OnboardingImageMimeType,
} from '@avuny/workout-contracts';

/**
 * Slide image storage port (Slice 2, #10). The provider is an owner decision and
 * stays out of this module: no bucket name, key shape or signed-URL scheme is
 * baked in. Bind a real implementation in the platform server's composition
 * root once the provider is chosen; nothing below changes.
 */
export interface SlideImageUpload {
  bytes: ArrayBuffer;
  /** As reported by the browser; re-checked here and never trusted alone. */
  mimeType: string;
  filename: string;
}

export interface StoredSlideImage {
  url: string;
  mimeType: OnboardingImageMimeType;
  byteSize: number;
}

export interface SlideImageStorage {
  put(upload: SlideImageUpload): Promise<StoredSlideImage>;
  remove(url: string): Promise<void>;
}

export type SlideImageValidation =
  | { ok: true; mimeType: OnboardingImageMimeType }
  | { ok: false; code: 'IMAGE_TYPE_NOT_ALLOWED' | 'IMAGE_TOO_LARGE' };

/** Type and size are validated server-side too, not only in the admin app. */
export function validateSlideImage(upload: SlideImageUpload): SlideImageValidation {
  const mime = onboardingImageMimeTypeSchema.safeParse(upload.mimeType);
  if (!mime.success) return { ok: false, code: 'IMAGE_TYPE_NOT_ALLOWED' };
  if (upload.bytes.byteLength <= 0 || upload.bytes.byteLength > ONBOARDING_IMAGE_MAX_BYTES) {
    return { ok: false, code: 'IMAGE_TOO_LARGE' };
  }
  return { ok: true, mimeType: mime.data };
}

/** Dev/test implementation: keeps bytes in memory and hands back a placeholder URL. */
export class InMemorySlideImageStorage implements SlideImageStorage {
  private readonly objects = new Map<string, { bytes: ArrayBuffer; mimeType: OnboardingImageMimeType }>();

  async put(upload: SlideImageUpload): Promise<StoredSlideImage> {
    const validation = validateSlideImage(upload);
    if (!validation.ok) throw new Error(validation.code);
    const key = crypto.randomUUID();
    this.objects.set(key, { bytes: upload.bytes, mimeType: validation.mimeType });
    return {
      url: `memory://slides/${key}`,
      mimeType: validation.mimeType,
      byteSize: upload.bytes.byteLength,
    };
  }

  async remove(url: string): Promise<void> {
    const key = url.slice('memory://slides/'.length);
    this.objects.delete(key);
  }
}
