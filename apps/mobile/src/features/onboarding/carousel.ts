import {
  publicSlidesResponseSchema,
  type PublicSlide,
  type PublicSlidesResponse,
} from '@avuny/workout-contracts';

/**
 * Onboarding carousel data (Slice 2, #10), kept out of the screen so the caching
 * rules can be tested without a device.
 *
 * The rule the server and the app share: the public payload carries a `version`
 * that is a hash of exactly what the carousel renders, and the route sends it as
 * the `ETag`. The app stores the last payload it saw with that version, asks
 * `If-None-Match: <version>`, and on 304 keeps what it has. Nothing here invents
 * a second cache key.
 */
export interface CarouselStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export type CarouselSource = 'network' | 'cache' | 'bundled';

export interface CarouselResult {
  slides: PublicSlide[];
  version: string | null;
  source: CarouselSource;
}

export const CAROUSEL_STORAGE_KEY = 'onboarding.carousel.v1';

/** The stored payload is untrusted input: it may be from an older app version. */
export function parseStoredCarousel(raw: string | null): PublicSlidesResponse | null {
  if (!raw) return null;
  try {
    const parsed = publicSlidesResponseSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export interface LoadCarouselOptions {
  fetchFn: typeof fetch;
  baseUrl: string;
  storage: CarouselStorage;
  /** Shipped with the app; used when there is no cache and no network. */
  bundled: PublicSlide[];
}

/**
 * Launch path: show something immediately, then refresh.
 *
 * - Cached payload: returned as the first result and revalidated in the
 *   background; a 304 leaves it in place, a 200 replaces it.
 * - No cache: one network attempt; on failure the bundled defaults are used.
 *
 * Never throws for network problems: a carousel that fails to load must not
 * block the screen behind it.
 */
export async function loadCarousel(options: LoadCarouselOptions): Promise<CarouselResult> {
  const cached = parseStoredCarousel(await options.storage.getItem(CAROUSEL_STORAGE_KEY));

  const request = async (etag: string | null): Promise<PublicSlidesResponse | null> => {
    try {
      const res = await options.fetchFn(`${options.baseUrl.replace(/\/$/, '')}/onboarding/slides`, {
        headers: etag ? { 'if-none-match': `"${etag}"` } : {},
      });
      if (res.status === 304) return null;
      if (!res.ok) return null;
      const parsed = publicSlidesResponseSchema.safeParse(await res.json());
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  };

  if (cached) {
    const fresh = await request(cached.version);
    if (fresh) {
      await options.storage.setItem(CAROUSEL_STORAGE_KEY, JSON.stringify(fresh));
      return { slides: fresh.slides, version: fresh.version, source: 'network' };
    }
    return { slides: cached.slides, version: cached.version, source: 'cache' };
  }

  const fresh = await request(null);
  if (fresh) {
    await options.storage.setItem(CAROUSEL_STORAGE_KEY, JSON.stringify(fresh));
    return { slides: fresh.slides, version: fresh.version, source: 'network' };
  }
  return { slides: options.bundled, version: null, source: 'bundled' };
}
