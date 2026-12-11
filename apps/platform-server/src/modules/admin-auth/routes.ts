import type { Context } from 'hono';
import { AdminAuthServiceError, type AdminAuthService } from './service';
import { clientKeyOf, type AdminSignInRateLimiter } from './rate-limit';
import type { RouteDef } from '../../route-builder';

/**
 * Admin auth boundary routes (Slice 2, #10). Sign-in is the only public route
 * here: it is how an admin gets a token. Everything else in the admin API is
 * permissioned and resolves its principal from that token.
 */
function failure(error: unknown): Response {
  if (error instanceof AdminAuthServiceError) {
    return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
  }
  throw error;
}

/** Bearer token from the Authorization header. Admin tokens only, never mobile. */
export function adminBearerToken(c: Context): string {
  const header = c.req.header('authorization') ?? '';
  const [scheme, value] = header.split(' ');
  return scheme?.toLowerCase() === 'bearer' && value ? value : '';
}

async function jsonBody(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}

export function adminAuthRoutes(
  service: AdminAuthService,
  options: { limiter?: AdminSignInRateLimiter; now?: () => Date } = {},
): RouteDef[] {
  const limiter = options.limiter;
  const now = options.now ?? (() => new Date());
  return [
    {
      method: 'post',
      path: '/admin/auth/sign-in',
      handler: async (c) => {
        const clientKey = clientKeyOf(c.req.raw.headers);
        // No client identity means no per-client counter. That fails open for
        // availability and is named in the module README rather than silently
        // bucketing every caller together.
        if (limiter && clientKey && limiter.isLimited(clientKey, now())) {
          const retryAfter = limiter.retryAfterSeconds(clientKey, now());
          return Response.json(
            { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again in a few minutes.' } },
            { status: 429, headers: { 'retry-after': String(retryAfter) } },
          );
        }
        try {
          const result = await service.signIn(await jsonBody(c));
          if (limiter && clientKey) limiter.recordSuccess(clientKey);
          return c.json(result);
        } catch (error) {
          if (limiter && clientKey && error instanceof AdminAuthServiceError && error.status === 401) {
            limiter.recordFailure(clientKey, now());
          }
          return failure(error);
        }
      },
    },
    {
      method: 'post',
      path: '/admin/auth/sign-out',
      permission: 'slides:write',
      handler: async (c) => {
        await service.signOut(adminBearerToken(c));
        return c.body(null, 204);
      },
    },
    {
      method: 'get',
      path: '/admin/auth/me',
      permission: 'slides:write',
      handler: async (c) => {
        try {
          return c.json(await service.session(adminBearerToken(c)));
        } catch (error) {
          return failure(error);
        }
      },
    },
  ];
}
