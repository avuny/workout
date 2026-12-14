import { describe, expect, it } from 'vitest';
import {
  CAROUSEL_STORAGE_KEY,
  loadCarousel,
  parseStoredCarousel,
  type CarouselStorage,
} from './carousel';

const slide = (id: string, title: string) => ({
  id,
  title,
  subtitle: null,
  imageUrl: 'https://cdn.example.com/slides/a.png',
});

const payload = (version: string, titles: string[]) => ({
  version,
  slides: titles.map((title, index) => slide(`00000000-0000-4000-8000-00000000000${index}`, title)),
});

function memoryStorage(initial: string | null = null): CarouselStorage & { value: () => string | null } {
  let stored = initial;
  return {
    async getItem(key) {
      return key === CAROUSEL_STORAGE_KEY ? stored : null;
    },
    async setItem(key, value) {
      if (key === CAROUSEL_STORAGE_KEY) stored = value;
    },
    value: () => stored,
  };
}

function respond(body: unknown, status = 200, seen?: { etag?: string | null }): typeof fetch {
  return (async (_url: string, init?: RequestInit) => {
    if (seen) seen.etag = (init?.headers as Record<string, string> | undefined)?.['if-none-match'] ?? null;
    if (status === 304) return new Response(null, { status: 304 });
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
}

describe('parseStoredCarousel', () => {
  it('accepts a stored payload and rejects junk or a foreign shape', () => {
    expect(parseStoredCarousel(JSON.stringify(payload('v1', ['A'])))?.version).toBe('v1');
    expect(parseStoredCarousel('not json')).toBeNull();
    expect(parseStoredCarousel(JSON.stringify({ version: 'v1', slides: [{ id: 'x' }] }))).toBeNull();
    expect(parseStoredCarousel(null)).toBeNull();
  });
});

describe('loadCarousel', () => {
  it('fetches, stores and reports the network payload on a cold start', async () => {
    const storage = memoryStorage();
    const result = await loadCarousel({
      fetchFn: respond(payload('v1', ['Train anywhere'])),
      baseUrl: 'http://api.test',
      storage,
      bundled: [],
    });
    expect(result.source).toBe('network');
    expect(result.version).toBe('v1');
    expect(result.slides.map((s) => s.title)).toEqual(['Train anywhere']);
    expect(parseStoredCarousel(storage.value())?.version).toBe('v1');
  });

  it('sends the cached version as If-None-Match and keeps the cache on 304', async () => {
    const storage = memoryStorage(JSON.stringify(payload('v1', ['Cached'])));
    const seen: { etag?: string | null } = {};
    const result = await loadCarousel({
      fetchFn: respond(null, 304, seen),
      baseUrl: 'http://api.test',
      storage,
      bundled: [],
    });
    expect(seen.etag).toBe('"v1"');
    expect(result.source).toBe('cache');
    expect(result.slides.map((s) => s.title)).toEqual(['Cached']);
    expect(parseStoredCarousel(storage.value())?.version).toBe('v1');
  });

  it('replaces the cache when the server has a new version', async () => {
    const storage = memoryStorage(JSON.stringify(payload('v1', ['Old'])));
    const result = await loadCarousel({
      fetchFn: respond(payload('v2', ['New', 'Second'])),
      baseUrl: 'http://api.test',
      storage,
      bundled: [],
    });
    expect(result.source).toBe('network');
    expect(result.version).toBe('v2');
    expect(result.slides.map((s) => s.title)).toEqual(['New', 'Second']);
    expect(parseStoredCarousel(storage.value())?.version).toBe('v2');
  });

  it('falls back to the cache when the network is down', async () => {
    const storage = memoryStorage(JSON.stringify(payload('v1', ['Cached'])));
    const offline = (async () => {
      throw new Error('offline');
    }) as typeof fetch;
    const result = await loadCarousel({ fetchFn: offline, baseUrl: 'http://api.test', storage, bundled: [] });
    expect(result.source).toBe('cache');
    expect(result.slides.map((s) => s.title)).toEqual(['Cached']);
  });

  it('falls back to the bundled defaults on a first launch with no network', async () => {
    const storage = memoryStorage();
    const offline = (async () => {
      throw new Error('offline');
    }) as typeof fetch;
    const result = await loadCarousel({
      fetchFn: offline,
      baseUrl: 'http://api.test',
      storage,
      bundled: [slide('00000000-0000-4000-8000-0000000000ff', 'Welcome')],
    });
    expect(result.source).toBe('bundled');
    expect(result.version).toBeNull();
    expect(result.slides.map((s) => s.title)).toEqual(['Welcome']);
  });

  it('ignores a server payload that does not match the contract', async () => {
    const storage = memoryStorage();
    const result = await loadCarousel({
      fetchFn: respond({ version: 'v1', slides: [{ id: 'nope' }] }),
      baseUrl: 'http://api.test',
      storage,
      bundled: [],
    });
    expect(result.source).toBe('bundled');
    expect(result.slides).toEqual([]);
  });
});
