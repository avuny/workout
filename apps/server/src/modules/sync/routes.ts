import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import {
  syncPullRequestSchema,
  syncPullResponseSchema,
  syncPushRequestSchema,
  syncPushResponseSchema,
} from '@avuny/workout-contracts';
import type { Context, MiddlewareHandler } from 'hono';
import { SyncNotPersistedError } from './repository';
import {
  SyncFeatureNotEnabledError,
  SyncValidationError,
  type SyncService,
} from './service';

/**
 * `POST /sync/push` and `POST /sync/pull` (Slice 8 server slice,
 * #16), on OpenAPIHono + createRoute so the OpenAPI document for
 * these paths is derived from the routes themselves (see
 * scripts/generate-openapi.ts) instead of hand-assembled beside
 * them — new routes land derived, per #71 step 1. Auth is
 * required — sync is per-user data, there is no guest sync — and a
 * missing/invalid bearer token is 401, never a silent downgrade.
 * The `sync` entitlement feature is enforced in the service (403
 * `FEATURE_NOT_ENABLED`, nothing stored); per-change refusals ride
 * in the 200 push response as typed `rejected` entries, not as a
 * whole-batch error.
 *
 * 503 `SYNC_NOT_PERSISTED` is the refusal from a store that cannot
 * survive a restart (`SyncNotPersistedError`): accepting a batch there
 * would let the client ack rows the server is about to forget.
 */

type SyncVariables = { syncUserId: string };
type SyncMiddleware = MiddlewareHandler<{ Variables: SyncVariables }>;

const errorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

const jsonResponse = <S extends z.ZodType>(schema: S, description = 'OK') => ({
  description,
  content: { 'application/json': { schema } },
});
const errorResponseDef = {
  description: 'Typed sync error',
  content: { 'application/json': { schema: errorSchema } },
};
const jsonRequest = <S extends z.ZodType>(schema: S) => ({
  body: { required: true, content: { 'application/json': { schema } } },
});
const bearer = [{ bearerAuth: [] }];

function errorBody(
  c: Context,
  code: string,
  message: string,
  status: 400 | 401 | 403 | 503,
) {
  return c.json({ error: { code, message } }, status);
}

export function createSyncApp(deps: {
  service: SyncService;
  /** Resolves a bearer token to a user id, or null when invalid. */
  authenticate: (token: string) => Promise<string | null>;
}): OpenAPIHono<{ Variables: SyncVariables }> {
  const app = new OpenAPIHono<{ Variables: SyncVariables }>({
    // Schema validation failures answer the same typed VALIDATION
    // body the service-level parse produced before.
    defaultHook: (result, c) => {
      if (!result.success) {
        return errorBody(
          c,
          'VALIDATION',
          c.req.path.endsWith('/push')
            ? 'Push request is not valid.'
            : 'Pull request is not valid.',
          400,
        );
      }
    },
  });
  app.openAPIRegistry.registerComponent('securitySchemes', 'bearerAuth', {
    type: 'http',
    scheme: 'bearer',
  });

  // Auth runs before body validation, as the RouteDef handler did:
  // an unauthenticated caller gets 401 whatever the body holds.
  const requireUser: SyncMiddleware = async (c, next) => {
    const header = c.req.header('authorization');
    const token = header?.replace(/^Bearer\s+/i, '').trim();
    const userId = token ? await deps.authenticate(token) : null;
    if (!userId) {
      return errorBody(c, 'UNAUTHORIZED', 'Sign in to continue.', 401);
    }
    c.set('syncUserId', userId);
    await next();
  };

  // Malformed JSON (or a JSON body sent with a non-JSON content
  // type) answers the typed VALIDATION error, as before; the
  // zod-openapi validator alone would answer plain text / 415.
  const jsonBody: SyncMiddleware = async (c, next) => {
    const text = await c.req.raw
      .clone()
      .text()
      .catch(() => '');
    try {
      JSON.parse(text);
    } catch {
      return errorBody(c, 'VALIDATION', 'Request body must be JSON.', 400);
    }
    if (
      !(c.req.header('content-type') ?? '')
        .toLowerCase()
        .startsWith('application/json')
    ) {
      const headers = new Headers(c.req.raw.headers);
      headers.set('content-type', 'application/json');
      c.req.raw = new Request(c.req.raw.url, {
        method: c.req.raw.method,
        headers,
        body: text,
      });
    }
    await next();
  };

  async function handle<T>(
    c: Context<{ Variables: SyncVariables }>,
    run: (userId: string) => Promise<T>,
  ) {
    try {
      return c.json(await run(c.get('syncUserId')), 200);
    } catch (error) {
      if (
        error instanceof SyncFeatureNotEnabledError ||
        error instanceof SyncValidationError ||
        error instanceof SyncNotPersistedError
      ) {
        return errorBody(c, error.code, error.message, error.status);
      }
      throw error;
    }
  }

  app.openapi(
    createRoute({
      method: 'post',
      path: '/sync/push',
      operationId: 'syncPush',
      security: bearer,
      middleware: [requireUser, jsonBody],
      request: jsonRequest(syncPushRequestSchema),
      responses: {
        200: jsonResponse(
          syncPushResponseSchema,
          'Accepted keys, per-change rejections, server time, cursor',
        ),
        400: errorResponseDef,
        401: errorResponseDef,
        403: errorResponseDef,
        503: errorResponseDef,
      },
    }),
    (c) =>
      handle(c, (userId) => deps.service.push(userId, c.req.valid('json'))),
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/sync/pull',
      operationId: 'syncPull',
      security: bearer,
      middleware: [requireUser, jsonBody],
      request: jsonRequest(syncPullRequestSchema),
      responses: {
        200: jsonResponse(
          syncPullResponseSchema,
          'Changes since cursor, server time, next cursor',
        ),
        400: errorResponseDef,
        401: errorResponseDef,
        403: errorResponseDef,
        503: errorResponseDef,
      },
    }),
    (c) =>
      handle(c, (userId) => deps.service.pull(userId, c.req.valid('json'))),
  );

  return app;
}

/**
 * The derived OpenAPI document for the sync paths, from the same
 * route definitions the server runs. Handlers never execute during
 * document generation, so the service is a stub that throws if
 * touched.
 */
export function syncOpenAPIDocument() {
  const unusedService = new Proxy(
    {},
    {
      get() {
        throw new Error(
          'sync service must not be called while generating the OpenAPI document',
        );
      },
    },
  ) as SyncService;
  return createSyncApp({
    service: unusedService,
    authenticate: async () => null,
  }).getOpenAPIDocument({
    openapi: '3.0.0',
    info: { title: 'Workout API', version: '1.0.0' },
  });
}
