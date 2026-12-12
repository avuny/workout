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

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.byteLength < signature.length) return false;
  return signature.every((byte, index) => bytes[index] === byte);
}

/**
 * The declared content type is client-controlled, so the bytes have to agree
 * with it. A file labelled image/png that is not a PNG is rejected here rather
 * than stored and served under a type it does not have.
 */
export function matchesImageSignature(bytes: Uint8Array, mimeType: OnboardingImageMimeType): boolean {
  if (mimeType === 'image/png') return startsWith(bytes, PNG_SIGNATURE);
  if (mimeType === 'image/jpeg') return startsWith(bytes, JPEG_SIGNATURE);
  // WebP is a RIFF container: "RIFF" <size> "WEBP".
  const riff = bytes.byteLength >= 12 && startsWith(bytes, [0x52, 0x49, 0x46, 0x46]);
  const webp =
    bytes.byteLength >= 12 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;
  return riff && webp;
}

/** Type, size and the file's own signature are validated server-side. */
export function validateSlideImage(upload: SlideImageUpload): SlideImageValidation {
  const mime = onboardingImageMimeTypeSchema.safeParse(upload.mimeType);
  if (!mime.success) return { ok: false, code: 'IMAGE_TYPE_NOT_ALLOWED' };
  if (upload.bytes.byteLength <= 0 || upload.bytes.byteLength > ONBOARDING_IMAGE_MAX_BYTES) {
    return { ok: false, code: 'IMAGE_TOO_LARGE' };
  }
  if (!matchesImageSignature(new Uint8Array(upload.bytes), mime.data)) {
    return { ok: false, code: 'IMAGE_TYPE_NOT_ALLOWED' };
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
