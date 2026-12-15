import { describe, expect, it } from 'vitest';
import {
  CATALOG_SEED,
  CATALOG_SEED_VERSION,
  CatalogServiceError,
  InMemoryCatalogRepository,
  createCatalogService,
  type CatalogService,
} from '@avuny/workout-catalog';
import { catalogOpenAPIDocument, createCatalogApp } from './routes';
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
    expect(res.headers.get('cache-control')).toBe('public, max-age=60');
  });
  it('defaults sinceVersion to 0 when omitted', async () => {
    const res = await app(service()).request('/catalog/exercises');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { sinceVersion: number; upserts: unknown[] };
    expect(body.sinceVersion).toBe(0);
    expect(body.upserts).toHaveLength(28);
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
  it('bad version answers the typed VALIDATION body, not a plain-text 400', async () => {
    for (const query of ['sinceVersion=-1', 'sinceVersion=abc', 'sinceVersion=1.5']) {
      const res = await app(service()).request(`/catalog/exercises?${query}`);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({
        error: { code: 'VALIDATION', message: 'Check the exercise fields and try again.' },
      });
    }
  });
  it('304 only when the delta is empty: a matching ETag with rows still answers 200', async () => {
    const catalog = service();
    const real = catalog.deltaSince.bind(catalog);
    // Force the version to match the client's ETag while rows are pending:
    // the empty-delta condition, not the ETag alone, gates the 304.
    catalog.deltaSince = async () => ({ ...(await real(0)), version: 1 });
    const res = await app(catalog).request('/catalog/exercises?sinceVersion=0', {
      headers: { 'if-none-match': '"1"' },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { upserts: unknown[] };
    expect(body.upserts).toHaveLength(28);
  });
  it('undeclared service-error status rethrows instead of answering outside the document', async () => {
    const catalog = service();
    catalog.deltaSince = async () => {
      throw new CatalogServiceError('EXERCISE_NOT_FOUND', 404);
    };
    const hono = createCatalogApp(catalog);
    hono.onError((error) => {
      throw error;
    });
    await expect(hono.request('/catalog/exercises')).rejects.toMatchObject({
      name: 'Error',
      code: 'EXERCISE_NOT_FOUND',
      status: 404,
    });
  });
  it('derived OpenAPI document carries exactly the catalog operation, public', () => {
    const doc = catalogOpenAPIDocument();
    const operations = Object.entries(doc.paths ?? {}).flatMap(([path, ops]) =>
      Object.entries(ops ?? {}).map(
        ([method, op]) => `${method} ${path} ${(op as { operationId?: string }).operationId}`,
      ),
    );
    expect(operations).toEqual(['get /catalog/exercises getExerciseCatalogDelta']);
    const op = (doc.paths?.['/catalog/exercises'] as unknown as { get: Record<string, unknown> }).get;
    expect(op.security).toBeUndefined();
    expect(op.parameters).toEqual([
      {
        schema: { type: 'integer', minimum: 0, default: 0 },
        required: false,
        name: 'sinceVersion',
        in: 'query',
      },
    ]);
    expect(Object.keys(op.responses as object).sort()).toEqual(['200', '304', '400']);
  });
});
