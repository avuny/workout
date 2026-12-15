/**
 * Generates apps/server/openapi/openapi.json, the document Orval clients
 * for mobile/platform-admin are generated from — never hand-write client
 * types.
 *
 * Whole-document derivation (#71, OpenAPI chain step 1): paths whose
 * module has converted to OpenAPIHono/createRoute are derived from the
 * route definitions the server runs (auth and sync, via
 * authOpenAPIDocument / syncOpenAPIDocument).
 * The remaining paths are still hand-assembled below from contract Zod
 * schemas until their module's step; they are named in
 * HAND_ASSEMBLED_PATHS, a checked-in list that only shrinks — converting
 * a module removes its paths from the list, and the generator fails if
 * a hand-assembled path collides with a derived one, so a converted
 * module can never be silently overridden by the leftover list.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  entitlementsSchema,
  publicSlidesResponseSchema,
  exerciseCatalogDeltaSchema,
} from '@avuny/workout-contracts';
import { authOpenAPIDocument } from '../src/modules/auth/routes';
import { syncOpenAPIDocument } from '../src/modules/sync/routes';

const json = (schema: z.ZodType) => {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, { target: 'openapi-3.0' }) as Record<string, unknown>;
  return { content: { 'application/json': { schema: rest } } };
};
const ok = (schema: z.ZodType, description = 'OK') => ({ description, ...json(schema) });
const error = {
  description: 'Typed auth error',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: { code: { type: 'string' }, message: { type: 'string' } },
            required: ['code', 'message'],
          },
        },
        required: ['error'],
      },
    },
  },
};

/**
 * Paths still hand-assembled below. This list only shrinks: a module's
 * OpenAPI step deletes its entries here and in handAssembledPaths, and
 * the derived document takes over. Adding a path here is a step
 * backwards — new routes land on OpenAPIHono/createRoute instead.
 */
const HAND_ASSEMBLED_PATHS = [
  '/health',
  '/onboarding/slides',
  '/catalog/exercises',
  '/entitlements',
] as const;

const handAssembledPaths = {
  '/health': {
    get: {
      operationId: 'getHealth',
      responses: {
        '200': ok(z.object({ ok: z.boolean() })),
      },
    },
  },
  '/onboarding/slides': {
    get: {
      // Public: no security. The version doubles as the ETag, so a client that
      // sends it back as If-None-Match gets 304 and keeps its cache.
      operationId: 'getPublicOnboardingSlides',
      responses: {
        '200': {
          ...ok(publicSlidesResponseSchema, 'Published slides in order'),
          headers: {
            ETag: { schema: { type: 'string' }, description: 'The payload version, quoted.' },
            'Cache-Control': { schema: { type: 'string' } },
          },
        },
        '304': { description: 'The client already has this version' },
      },
    },
  },
  '/catalog/exercises': {
    get: {
      // Public: no security. Delta since the client's stored catalog
      // version; ETag is the catalog version.
      operationId: 'getExerciseCatalogDelta',
      parameters: [
        {
          name: 'sinceVersion',
          in: 'query',
          required: false,
          schema: { type: 'integer', minimum: 0, default: 0 },
        },
      ],
      responses: {
        '200': {
          ...ok(exerciseCatalogDeltaSchema, 'Catalog delta since sinceVersion'),
          headers: {
            ETag: { schema: { type: 'string' }, description: 'The catalog version, quoted.' },
            'Cache-Control': { schema: { type: 'string' } },
          },
        },
        '304': { description: 'The client already has this catalog version' },
        '400': error,
      },
    },
  },
  '/entitlements': {
    get: {
      // Optional auth: no token is a guest (default plan); an invalid
      // token is 401, never silently guest. ETag covers the resolved
      // payload, so If-None-Match can 304.
      operationId: 'getEntitlements',
      security: [{ bearerAuth: [] }, {}],
      responses: {
        '200': {
          ...ok(entitlementsSchema, 'Effective entitlements for the caller'),
          headers: {
            ETag: { schema: { type: 'string' }, description: 'Config version + payload hash, quoted.' },
            'Cache-Control': { schema: { type: 'string' } },
          },
        },
        '304': { description: 'The client already has these entitlements' },
        '401': error,
      },
    },
  },
};

const derivedPaths = {
  ...(authOpenAPIDocument().paths ?? {}),
  ...(syncOpenAPIDocument().paths ?? {}),
};

const handKeys = Object.keys(handAssembledPaths);
const listedKeys = [...HAND_ASSEMBLED_PATHS];
if (handKeys.length !== listedKeys.length || handKeys.some((path) => !listedKeys.includes(path as never))) {
  throw new Error(
    `HAND_ASSEMBLED_PATHS (${listedKeys.join(', ')}) does not match the hand-assembled ` +
      `paths (${handKeys.join(', ')}); the list only shrinks as modules convert.`,
  );
}
for (const path of handKeys) {
  if (path in derivedPaths) {
    throw new Error(
      `Hand-assembled path ${path} collides with a derived path; remove it from ` +
        'HAND_ASSEMBLED_PATHS and handAssembledPaths — the route definitions own it now.',
    );
  }
}

const spec = {
  openapi: '3.0.0',
  info: { title: 'Workout API', version: '1.0.0' },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer' },
    },
  },
  paths: {
    ...handAssembledPaths,
    ...derivedPaths,
  },
};

const here = dirname(fileURLToPath(import.meta.url));
const outputPath = join(here, '..', 'openapi', 'openapi.json');
mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(spec, null, 2)}\n`, 'utf-8');
console.log('OpenAPI spec generated at', outputPath);
