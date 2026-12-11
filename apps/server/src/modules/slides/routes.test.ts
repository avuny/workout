import { Hono, type Context } from 'hono';
import { describe, expect, it } from 'vitest';
import type { RouteDef } from '../../route-builder';
import { InMemorySlideRepository } from './repository';
import { publicSlideRoutes } from './routes';
import { createSlideService, type SlideService } from './service';
import { InMemorySlideImageStorage } from './storage';

/**
 * `registerRoutes` in this tree is still the scaffold stub (it registers nothing);
 * Slice 1 replaces it. Until that lands, mount the same route definitions here the
 * way the real builder will, so these tests exercise the route module itself.
 */
function mount(hono: Hono, routes: RouteDef[]): Hono {
  for (const route of routes) {
    hono[route.method](route.path, route.handler as (c: Context) => Response | Promise<Response>);
  }
  return hono;
}

const image = {
  imageUrl: 'https://cdn.example.com/slides/welcome.webp',
  imageMimeType: 'image/webp' as const,
  imageByteSize: 240_000,
};

function service(): SlideService {
  return createSlideService({
    repository: new InMemorySlideRepository(),
    storage: new InMemorySlideImageStorage(),
  });
}

describe('GET /onboarding/slides', () => {
  it('serves the published slides with an ETag and no auth', async () => {
    const slides = service();
    await slides.createSlide({ title: 'Train anywhere', ...image });
    await slides.createSlide({ title: 'Track everything', ...image });
    const hono = mount(new Hono(), publicSlideRoutes(slides));

    const res = await hono.request('/onboarding/slides');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { version: string; slides: { title: string }[] };
    expect(body.slides.map((slide) => slide.title)).toEqual(['Train anywhere', 'Track everything']);
    expect(res.headers.get('etag')).toBe(`"${body.version}"`);
    expect(res.headers.get('cache-control')).toContain('max-age=60');
  });

  it('answers 304 when the client already has that version', async () => {
    const slides = service();
    await slides.createSlide({ title: 'Train anywhere', ...image });
    const hono = mount(new Hono(), publicSlideRoutes(slides));

    const first = await hono.request('/onboarding/slides');
    const etag = first.headers.get('etag') ?? '';
    expect(etag).not.toBe('');
    const second = await hono.request('/onboarding/slides', { headers: { 'if-none-match': etag } });
    expect(second.status).toBe(304);
    expect(await second.text()).toBe('');
  });

  it('changes the ETag after an admin mutation', async () => {
    const slides = service();
    const hono = mount(new Hono(), publicSlideRoutes(slides));
    const created = await slides.createSlide({ title: 'First', ...image });
    const before = (await hono.request('/onboarding/slides')).headers.get('etag');
    expect(before).not.toBeNull();
    await slides.setActive(created.id, { isActive: false });
    const after = (await hono.request('/onboarding/slides')).headers.get('etag');
    expect(after).not.toBe(before);
  });
});
