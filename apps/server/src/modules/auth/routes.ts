import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import {
  authErrorMessages,
  currentUserResponseSchema,
  forgotPasswordRequestSchema,
  forgotPasswordResponseSchema,
  guestClaimRequestSchema,
  guestClaimResponseSchema,
  linkIdentityRequestSchema,
  linkedIdentitiesResponseSchema,
  refreshResponseSchema,
  registerRequestSchema,
  registerResponseSchema,
  resendEmailOtpResponseSchema,
  resetPasswordRequestSchema,
  signInRequestSchema,
  signInResponseSchema,
  unlinkIdentityRequestSchema,
  verifyEmailOtpRequestSchema,
  verifyEmailOtpResponseSchema,
  type AuthErrorCode,
  type Permission,
} from '@avuny/workout-contracts';
import type { Context, MiddlewareHandler } from 'hono';
import type { AuthPrincipal, AuthVariables } from '../../route-builder';
import { GuestClaimError } from './claim';
import { LinkingError } from './linking';
import { AuthServiceError, type AuthService } from './service';

/**
 * Auth routes on OpenAPIHono + createRoute (#71, OpenAPI chain step 1).
 * The contract schemas below are the route request/response schemas, so
 * the OpenAPI document for these paths is derived from the routes
 * themselves (see scripts/generate-openapi.ts) instead of hand-assembled
 * beside them. Paths, statuses, the typed error body, en/ar messages,
 * permission gating and fail-closed semantics are unchanged from the
 * RouteDef version this replaced.
 */

type Authenticate = (c: Context) => Promise<AuthPrincipal | null>;
type AuthMiddleware = MiddlewareHandler<{ Variables: AuthVariables }>;

function localeOf(c: Context): 'en' | 'ar' {
  return (c.req.header('accept-language') ?? '').toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 429 | 503;

function errorResponse<S extends ErrorStatus>(c: Context, code: AuthErrorCode, status: S) {
  return c.json({ error: { code, message: authErrorMessages[code][localeOf(c)] } }, status);
}

/**
 * Service errors carry a status union wider than any one route's
 * declared responses. Each handler names the statuses its route
 * declares; an undeclared status rethrows (fails loud in tests/CI)
 * instead of answering a response the OpenAPI document does not carry.
 */
function serviceError<S extends ErrorStatus>(
  c: Context,
  error: Error & { code: AuthErrorCode; status: number },
  allowed: readonly S[],
) {
  if (!(allowed as readonly number[]).includes(error.status)) throw error;
  return errorResponse(c, error.code, error.status as S);
}

export function bearerToken(c: Context): string {
  return (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '');
}

/**
 * Permission gate, run as route middleware so it executes before request
 * validation exactly as registerRoutes wrapped the handler before.
 * Fail-closed: without an authenticate function the route refuses
 * instead of running unprotected.
 */
function requirePermission(permission: Permission, authenticate?: Authenticate): AuthMiddleware {
  return async (c, next) => {
    if (!authenticate) {
      return c.json(
        { error: { code: 'FORBIDDEN', message: 'Permission enforcement is not configured.' } },
        403,
      );
    }
    const principal = await authenticate(c);
    if (!principal) {
      return c.json({ error: { code: 'UNAUTHORIZED', message: 'Sign in to continue.' } }, 401);
    }
    if (!principal.permissions.includes(permission)) {
      return c.json(
        { error: { code: 'FORBIDDEN', message: 'You do not have permission to do that.' } },
        403,
      );
    }
    c.set('auth', principal);
    await next();
  };
}

/**
 * The pre-OpenAPI handlers parsed the body themselves: malformed JSON
 * (or a JSON body sent with a non-JSON content type) answered the typed
 * VALIDATION error. The zod-openapi validator instead answers plain
 * text for malformed JSON and 415 for a non-JSON content type, so
 * normalise first to keep the typed error body on every bad-body path.
 */
const jsonBody: AuthMiddleware = async (c, next) => {
  const text = await c.req.raw.clone().text().catch(() => '');
  try {
    JSON.parse(text);
  } catch {
    return errorResponse(c, 'VALIDATION', 400);
  }
  if (!(c.req.header('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    const headers = new Headers(c.req.raw.headers);
    headers.set('content-type', 'application/json');
    c.req.raw = new Request(c.req.raw.url, { method: c.req.raw.method, headers, body: text });
  }
  await next();
};

const errorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});
const okSchema = z.object({ ok: z.boolean() });

const jsonResponse = <S extends z.ZodType>(schema: S, description = 'OK') => ({
  description,
  content: { 'application/json': { schema } },
});
const errorResponseDef = {
  description: 'Typed auth error',
  content: { 'application/json': { schema: errorSchema } },
};
const jsonRequest = <S extends z.ZodType>(schema: S) => ({
  body: { required: true, content: { 'application/json': { schema } } },
});
const bearer = [{ bearerAuth: [] }];

export function createAuthApp(
  authService: AuthService,
  authenticate?: Authenticate,
): OpenAPIHono<{ Variables: AuthVariables }> {
  const app = new OpenAPIHono<{ Variables: AuthVariables }>({
    // Schema validation failures answer the same typed VALIDATION body
    // the service-level parse produced before, localised en/ar.
    defaultHook: (result, c) => {
      if (!result.success) return errorResponse(c, 'VALIDATION', 400);
    },
  });
  app.openAPIRegistry.registerComponent('securitySchemes', 'bearerAuth', {
    type: 'http',
    scheme: 'bearer',
  });
  const sessionRead = () => requirePermission('auth:session:read', authenticate);

  app.openapi(
    createRoute({
      method: 'post',
      path: '/auth/register',
      operationId: 'register',
      middleware: [jsonBody],
      request: jsonRequest(registerRequestSchema),
      responses: {
        201: jsonResponse(registerResponseSchema, 'Registered'),
        400: errorResponseDef,
        409: errorResponseDef,
      },
    }),
    async (c) => {
      try {
        return c.json(await authService.register(c.req.valid('json')), 201);
      } catch (error) {
        if (error instanceof AuthServiceError) return serviceError(c, error, [400, 409]);
        throw error;
      }
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/auth/sign-in',
      operationId: 'signIn',
      middleware: [jsonBody],
      request: jsonRequest(signInRequestSchema),
      responses: {
        200: jsonResponse(signInResponseSchema),
        400: errorResponseDef,
        401: errorResponseDef,
        429: errorResponseDef,
      },
    }),
    async (c) => {
      try {
        return c.json(await authService.signIn(c.req.valid('json')), 200);
      } catch (error) {
        if (error instanceof AuthServiceError) return serviceError(c, error, [400, 401, 429]);
        throw error;
      }
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/auth/refresh',
      operationId: 'refreshSession',
      security: bearer,
      responses: {
        200: jsonResponse(refreshResponseSchema),
        401: errorResponseDef,
      },
    }),
    async (c) => {
      try {
        return c.json(await authService.refresh(bearerToken(c)), 200);
      } catch (error) {
        if (error instanceof AuthServiceError) return serviceError(c, error, [401]);
        throw error;
      }
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/auth/sign-out',
      operationId: 'signOut',
      security: bearer,
      responses: { 200: jsonResponse(okSchema) },
    }),
    async (c) => {
      await authService.signOut(bearerToken(c));
      return c.json({ ok: true }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'get',
      path: '/auth/me',
      operationId: 'getCurrentUser',
      security: bearer,
      middleware: [sessionRead()],
      responses: {
        200: jsonResponse(currentUserResponseSchema),
        401: errorResponseDef,
        403: errorResponseDef,
      },
    }),
    async (c) => {
      const session = await authService.authenticate(bearerToken(c));
      if (!session) return errorResponse(c, 'UNAUTHORIZED', 401);
      return c.json({ user: session.user, session: session.session }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/auth/email-otp/verify',
      operationId: 'verifyEmailOtp',
      security: bearer,
      middleware: [sessionRead(), jsonBody],
      request: jsonRequest(verifyEmailOtpRequestSchema),
      responses: {
        200: jsonResponse(verifyEmailOtpResponseSchema),
        400: errorResponseDef,
        401: errorResponseDef,
        429: errorResponseDef,
      },
    }),
    async (c) => {
      try {
        return c.json(await authService.verifyEmailOtp(bearerToken(c), c.req.valid('json')), 200);
      } catch (error) {
        if (error instanceof AuthServiceError) return serviceError(c, error, [400, 401, 429]);
        throw error;
      }
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/auth/email-otp/resend',
      operationId: 'resendEmailOtp',
      security: bearer,
      middleware: [sessionRead()],
      responses: {
        200: jsonResponse(resendEmailOtpResponseSchema),
        401: errorResponseDef,
        429: errorResponseDef,
      },
    }),
    async (c) => {
      try {
        return c.json(await authService.resendEmailOtp(bearerToken(c)), 200);
      } catch (error) {
        if (error instanceof AuthServiceError) return serviceError(c, error, [401, 429]);
        throw error;
      }
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/auth/forgot-password',
      operationId: 'forgotPassword',
      middleware: [jsonBody],
      request: jsonRequest(forgotPasswordRequestSchema),
      responses: {
        200: jsonResponse(forgotPasswordResponseSchema),
        400: errorResponseDef,
      },
    }),
    async (c) => {
      try {
        return c.json(await authService.forgotPassword(c.req.valid('json')), 200);
      } catch (error) {
        if (error instanceof AuthServiceError) return serviceError(c, error, [400]);
        throw error;
      }
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/auth/reset-password',
      operationId: 'resetPassword',
      middleware: [jsonBody],
      request: jsonRequest(resetPasswordRequestSchema),
      responses: {
        200: jsonResponse(okSchema),
        400: errorResponseDef,
        429: errorResponseDef,
      },
    }),
    async (c) => {
      try {
        return c.json(await authService.resetPassword(c.req.valid('json')), 200);
      } catch (error) {
        if (error instanceof AuthServiceError) return serviceError(c, error, [400, 429]);
        throw error;
      }
    },
  );

  // Account linking (#6). Session-scoped: linking requires the
  // signed-in account, never a silent merge on a matching email.
  app.openapi(
    createRoute({
      method: 'get',
      path: '/auth/identities',
      operationId: 'listLinkedIdentities',
      security: bearer,
      middleware: [sessionRead()],
      responses: {
        200: jsonResponse(linkedIdentitiesResponseSchema),
        401: errorResponseDef,
      },
    }),
    async (c) => {
      try {
        return c.json(await authService.listIdentities(bearerToken(c)), 200);
      } catch (error) {
        if (error instanceof AuthServiceError || error instanceof LinkingError) return serviceError(c, error, [401]);
        throw error;
      }
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/auth/identities/link',
      operationId: 'linkIdentity',
      security: bearer,
      middleware: [sessionRead(), jsonBody],
      request: jsonRequest(linkIdentityRequestSchema),
      responses: {
        200: jsonResponse(linkedIdentitiesResponseSchema),
        400: errorResponseDef,
        401: errorResponseDef,
        409: errorResponseDef,
        429: errorResponseDef,
        503: errorResponseDef,
      },
    }),
    async (c) => {
      try {
        return c.json(await authService.linkIdentity(bearerToken(c), c.req.valid('json')), 200);
      } catch (error) {
        if (error instanceof AuthServiceError || error instanceof LinkingError) return serviceError(c, error, [400, 401, 409, 429, 503]);
        throw error;
      }
    },
  );

  app.openapi(
    createRoute({
      method: 'post',
      path: '/auth/identities/unlink',
      operationId: 'unlinkIdentity',
      security: bearer,
      middleware: [sessionRead(), jsonBody],
      request: jsonRequest(unlinkIdentityRequestSchema),
      responses: {
        200: jsonResponse(linkedIdentitiesResponseSchema),
        400: errorResponseDef,
        401: errorResponseDef,
        404: errorResponseDef,
        409: errorResponseDef,
      },
    }),
    async (c) => {
      try {
        return c.json(await authService.unlinkIdentity(bearerToken(c), c.req.valid('json')), 200);
      } catch (error) {
        if (error instanceof AuthServiceError || error instanceof LinkingError) return serviceError(c, error, [400, 401, 404, 409]);
        throw error;
      }
    },
  );

  // Guest-to-account claim (#7). Authenticated: the caller is the account
  // that takes ownership of the guest's rows.
  app.openapi(
    createRoute({
      method: 'post',
      path: '/auth/guest/claim',
      operationId: 'claimGuestData',
      security: bearer,
      middleware: [sessionRead(), jsonBody],
      request: jsonRequest(guestClaimRequestSchema),
      responses: {
        200: jsonResponse(guestClaimResponseSchema, 'One result per requested entry'),
        400: errorResponseDef,
        401: errorResponseDef,
      },
    }),
    async (c) => {
      try {
        const { userId } = c.get('auth');
        return c.json(await authService.claimGuestData(userId, c.req.valid('json')), 200);
      } catch (error) {
        if (error instanceof GuestClaimError) return serviceError(c, error, [400]);
        throw error;
      }
    },
  );

  return app;
}

/**
 * The derived OpenAPI document for the auth paths, from the same route
 * definitions the server runs. Handlers never execute during document
 * generation, so the service is a stub that throws if touched.
 */
export function authOpenAPIDocument() {
  const unusedService = new Proxy(
    {},
    {
      get() {
        throw new Error('auth service must not be called while generating the OpenAPI document');
      },
    },
  ) as AuthService;
  return createAuthApp(unusedService).getOpenAPIDocument({
    openapi: '3.0.0',
    info: { title: 'Workout API', version: '1.0.0' },
  });
}
