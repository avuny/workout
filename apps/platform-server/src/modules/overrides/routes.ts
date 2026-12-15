import type { Context } from 'hono';
import type { RouteDef } from '../../route-builder';
import { OverrideServiceError, type OverrideService } from './service';

/**
 * Admin per-user overrides API (#15 slice 4) on the Slice 2 admin shell.
 * Every route declares `users:override`, so registerRoutes refuses them
 * without an authenticate hook and rejects principals without the
 * permission. Writes record themselves in the audit trail through the
 * builder's onMutation. DELETE is revoke (`revokedAt` + tombstone), never
 * a hard delete.
 */
function failure(error: unknown): Response {
  if (error instanceof OverrideServiceError) {
    return Response.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }
  throw error;
}

async function jsonBody(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}

export function adminOverrideRoutes(service: OverrideService): RouteDef[] {
  return [
    {
      method: 'get',
      path: '/admin/overrides',
      permission: 'users:override',
      handler: async (c) => {
        try {
          return c.json(await service.listAdmin(c.req.query('userId')));
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'post',
      path: '/admin/overrides',
      permission: 'users:override',
      handler: async (c) => {
        try {
          return c.json(await service.createOverride(await jsonBody(c)), 201);
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'patch',
      path: '/admin/overrides/:id',
      permission: 'users:override',
      handler: async (c) => {
        try {
          return c.json(
            await service.updateOverride(c.req.param('id') ?? '', await jsonBody(c)),
          );
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'delete',
      path: '/admin/overrides/:id',
      permission: 'users:override',
      handler: async (c) => {
        try {
          return c.json(await service.deleteOverride(c.req.param('id') ?? ''));
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'get',
      path: '/admin/overrides/preview/:userId',
      permission: 'users:override',
      handler: async (c) => {
        try {
          return c.json(await service.preview(c.req.param('userId') ?? ''));
        } catch (error) {
          return failure(error);
        }
      },
    },
  ];
}
