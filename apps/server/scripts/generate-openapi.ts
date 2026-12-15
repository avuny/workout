/**
 * Generates apps/server/openapi/openapi.json from contracts Zod schemas
 * (single source of truth). Orval clients for mobile/platform-admin are
 * generated from this document — never hand-write client types.
 * Adapted from books apps/server/scripts/generate-openapi.ts.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  currentUserResponseSchema,
  entitlementsSchema,
  publicSlidesResponseSchema,
  exerciseCatalogDeltaSchema,
  forgotPasswordRequestSchema,
  forgotPasswordResponseSchema,
  guestClaimRequestSchema,
  guestClaimResponseSchema,
  linkIdentityRequestSchema,
  linkedIdentitiesResponseSchema,
  unlinkIdentityRequestSchema,
  registerRequestSchema,
  refreshResponseSchema,
  registerResponseSchema,
  resendEmailOtpResponseSchema,
  resetPasswordRequestSchema,
  signInRequestSchema,
  signInResponseSchema,
  verifyEmailOtpRequestSchema,
  verifyEmailOtpResponseSchema,
} from '@avuny/workout-contracts';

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
const bearer = [{ bearerAuth: [] }];

const spec = {
  openapi: '3.0.0',
  info: { title: 'Workout API', version: '1.0.0' },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer' },
    },
  },
  paths: {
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
    '/auth/register': {
      post: {
        operationId: 'register',
        requestBody: { required: true, ...json(registerRequestSchema) },
        responses: { '201': ok(registerResponseSchema, 'Registered'), '400': error, '409': error },
      },
    },
    '/auth/sign-in': {
      post: {
        operationId: 'signIn',
        requestBody: { required: true, ...json(signInRequestSchema) },
        responses: { '200': ok(signInResponseSchema), '400': error, '401': error, '429': error },
      },
    },
    '/auth/refresh': {
      post: {
        operationId: 'refreshSession',
        security: bearer,
        responses: { '200': ok(refreshResponseSchema), '401': error },
      },
    },
    '/auth/sign-out': {
      post: {
        operationId: 'signOut',
        security: bearer,
        responses: { '200': ok(z.object({ ok: z.boolean() })) },
      },
    },
    '/auth/me': {
      get: {
        operationId: 'getCurrentUser',
        security: bearer,
        responses: { '200': ok(currentUserResponseSchema), '401': error, '403': error },
      },
    },
    '/auth/email-otp/verify': {
      post: {
        operationId: 'verifyEmailOtp',
        security: bearer,
        requestBody: { required: true, ...json(verifyEmailOtpRequestSchema) },
        responses: { '200': ok(verifyEmailOtpResponseSchema), '400': error, '401': error, '429': error },
      },
    },
    '/auth/email-otp/resend': {
      post: {
        operationId: 'resendEmailOtp',
        security: bearer,
        responses: { '200': ok(resendEmailOtpResponseSchema), '401': error, '429': error },
      },
    },
    '/auth/forgot-password': {
      post: {
        operationId: 'forgotPassword',
        requestBody: { required: true, ...json(forgotPasswordRequestSchema) },
        responses: { '200': ok(forgotPasswordResponseSchema), '400': error },
      },
    },
    '/auth/reset-password': {
      post: {
        operationId: 'resetPassword',
        requestBody: { required: true, ...json(resetPasswordRequestSchema) },
        responses: { '200': ok(z.object({ ok: z.boolean() })), '400': error, '429': error },
      },
    },
    '/auth/identities': {
      get: {
        // Account linking (#6): linked providers + sign-in method count.
        operationId: 'listLinkedIdentities',
        security: bearer,
        responses: { '200': ok(linkedIdentitiesResponseSchema), '401': error },
      },
    },
    '/auth/identities/link': {
      post: {
        operationId: 'linkIdentity',
        security: bearer,
        requestBody: { required: true, ...json(linkIdentityRequestSchema) },
        responses: {
          '200': ok(linkedIdentitiesResponseSchema),
          '400': error, '401': error, '409': error, '429': error, '503': error,
        },
      },
    },
    '/auth/identities/unlink': {
      post: {
        operationId: 'unlinkIdentity',
        security: bearer,
        requestBody: { required: true, ...json(unlinkIdentityRequestSchema) },
        responses: {
          '200': ok(linkedIdentitiesResponseSchema),
          '400': error, '401': error, '404': error, '409': error,
        },
      },
    },
    '/auth/guest/claim': {
      post: {
        // Guest rows claimed on sign-up (#7). Per entry: a row another account
        // owns comes back as `conflict` while the rest of the batch claims.
        operationId: 'claimGuestData',
        security: bearer,
        requestBody: { required: true, ...json(guestClaimRequestSchema) },
        responses: { '200': ok(guestClaimResponseSchema, 'One result per requested entry'), '400': error, '401': error },
      },
    },
  },
};

const here = dirname(fileURLToPath(import.meta.url));
const outputPath = join(here, '..', 'openapi', 'openapi.json');
mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(spec, null, 2)}\n`, 'utf-8');
console.log('OpenAPI spec generated at', outputPath);
