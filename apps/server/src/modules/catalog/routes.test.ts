import { describe, expect, it } from 'vitest';
import {
  CATALOG_SEED,
  CATALOG_SEED_VERSION,
  InMemoryCatalogRepository,
  createCatalogService,
  type CatalogService,
} from '@avuny/workout-catalog';
import { createDeps } from '../../deps';
import { createApp } from '../../index';

function app(catalog: CatalogService) {
  return createApp({ ...createDeps({ APP_ENV: 'test' }), catalog });
}
function service(): CatalogService {
  return createCatalogService({
    repository: new InMemoryCatalogRepository(CATALOG_SEED, CATALOG_SEED_VERSION),
  });
}

describe('GET /catalog/exercises', () => {
  it('serves the full seeded catalog delta with no auth', async () => {
    const res = await app(service()).request('/catalog/exercises?sinceVersion=0');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { version: number; upserts: unknown[] };
    expect(body.version).toBe(1);
    expect(body.upserts).toHaveLength(28);
    expect(res.headers.get('etag')).toBe('"1"');
  });
  it('admin edit arrives as a delta since the stored version', async () => {
    const catalog = service();
    await catalog.updateExercise(CATALOG_SEED[0]!.id, { name: 'Bench Press (edited)' });
    const res = await app(catalog).request('/catalog/exercises?sinceVersion=1');
    const body = (await res.json()) as { version: number; upserts: { name: string }[] };
    expect(body.version).toBe(2);
    expect(body.upserts.map((r) => r.name)).toEqual(['Bench Press (edited)']);
  });
  it('304 when up to date, 400 on a bad version', async () => {
    const hono = app(service());
    const res = await hono.request('/catalog/exercises?sinceVersion=1', {
      headers: { 'if-none-match': '"1"' },
    });
    expect(res.status).toBe(304);
    const bad = await hono.request('/catalog/exercises?sinceVersion=-1');
    expect(bad.status).toBe(400);
  });
});
