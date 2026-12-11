import type { Context } from 'hono';
import { AdminAuthServiceError, type AdminAuthService } from './service';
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

export function adminAuthRoutes(service: AdminAuthService): RouteDef[] {
  return [
    {
      method: 'post',
      path: '/admin/auth/sign-in',
      handler: async (c) => {
        try {
          return c.json(await service.signIn(await jsonBody(c)));
        } catch (error) {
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
