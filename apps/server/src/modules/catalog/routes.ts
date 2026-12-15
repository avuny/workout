import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import { CatalogServiceError, type CatalogService } from '@avuny/workout-catalog';
import { catalogErrorMessages, exerciseCatalogDeltaSchema } from '@avuny/workout-contracts';

/**
 * Public exercise catalog delta route (Slice 3, #11) on
 * OpenAPIHono + createRoute (#76, OpenAPI chain step 2). The contract
 * schemas below are the route request/response schemas, so the
 * OpenAPI document for this path is derived from the route itself
 * (see scripts/generate-openapi.ts) instead of hand-assembled beside
 * it. No authentication: the catalog is global, non-user data.
 * Clients pass their stored catalog version and apply
 * upserts/tombstones locally; deltas never carry custom rows, so
 * custom exercises are untouched by construction. ETag is the
 * catalog version. Behaviour is unchanged from the RouteDef version
 * this replaced.
 */

// Same shape as the contract's catalogDeltaQuerySchema (which the
// service still parses with), declared with the OpenAPI-extended zod
// so the documented parameter is integer/minimum 0/default 0: a bare
// z.coerce field renders as nullable in the derived document, which
// would leak `number | null` into the generated clients.
const catalogDeltaQuery = z.object({
  sinceVersion: z.coerce
    .number()
    .int()
    .min(0)
    .default(0)
    .openapi({ type: 'integer', minimum: 0, default: 0 }),
});

const errorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

export function createCatalogApp(service: CatalogService): OpenAPIHono {
  const app = new OpenAPIHono({
    // Query validation failures answer the same typed VALIDATION body
    // the service-level parse produced before.
    defaultHook: (result, c) => {
      if (!result.success) {
        return c.json(
          { error: { code: 'VALIDATION', message: catalogErrorMessages.VALIDATION.en } },
          400,
        );
      }
    },
  });

  app.openapi(
    createRoute({
      method: 'get',
      path: '/catalog/exercises',
      operationId: 'getExerciseCatalogDelta',
      request: { query: catalogDeltaQuery },
      responses: {
        200: {
          description: 'Catalog delta since sinceVersion',
          headers: {
            ETag: {
              schema: { type: 'string' },
              description: 'The catalog version, quoted.',
            },
            'Cache-Control': { schema: { type: 'string' } },
          },
          content: { 'application/json': { schema: exerciseCatalogDeltaSchema } },
        },
        304: { description: 'The client already has this catalog version' },
        400: {
          description: 'Typed catalog error',
          content: { 'application/json': { schema: errorSchema } },
        },
      },
    }),
    async (c) => {
      try {
        const body = await service.deltaSince(c.req.valid('query').sinceVersion);
        const etag = `"${body.version}"`;
        const headers = { etag, 'cache-control': 'public, max-age=60' };
        if (
          c.req.header('if-none-match') === etag &&
          body.upserts.length === 0 &&
          body.deletedIds.length === 0
        ) {
          return c.body(null, 304, headers);
        }
        return c.json(body, 200, headers);
      } catch (error) {
        // Only 400 is declared for this route; an undeclared status
        // rethrows (fails loud) instead of answering a response the
        // OpenAPI document does not carry.
        if (error instanceof CatalogServiceError && error.status === 400) {
          return c.json({ error: { code: error.code, message: error.message } }, 400);
        }
        throw error;
      }
    },
  );

  return app;
}

/**
 * The derived OpenAPI document for the catalog path, from the same
 * route definition the server runs. Handlers never execute during
 * document generation, so the service is a stub that throws if
 * touched.
 */
export function catalogOpenAPIDocument() {
  const unusedService = new Proxy(
    {},
    {
      get() {
        throw new Error('catalog service must not be called while generating the OpenAPI document');
      },
    },
  ) as CatalogService;
  return createCatalogApp(unusedService).getOpenAPIDocument({
    openapi: '3.0.0',
    info: { title: 'Workout API', version: '1.0.0' },
  });
}
