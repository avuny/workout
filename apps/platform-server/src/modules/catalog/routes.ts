import type { Context } from 'hono';
import { CatalogServiceError, type CatalogService } from '@avuny/workout-catalog';
import type { RouteDef } from '../../route-builder';

/**
 * Admin exercise-catalog API (Slice 3, #11) on the Slice 2 admin shell.
 * Every route declares `catalog:write`, so registerRoutes refuses them
 * without an authenticate hook and rejects principals without the permission.
 * Mutations bump the catalog version in the service, so the next public
 * delta (`GET /catalog/exercises?sinceVersion=`) carries the edit/delete.
 */
function failure(error: unknown): Response {
  if (error instanceof CatalogServiceError) {
    return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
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

export function adminCatalogRoutes(service: CatalogService): RouteDef[] {
  return [
    {
      method: 'get',
      path: '/admin/catalog/exercises',
      permission: 'catalog:write',
      handler: async (c) => {
        try {
          return c.json(await service.listAdmin());
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'post',
      path: '/admin/catalog/exercises',
      permission: 'catalog:write',
      handler: async (c) => {
        try {
          return c.json(await service.createExercise(await jsonBody(c)), 201);
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'patch',
      path: '/admin/catalog/exercises/:id',
      permission: 'catalog:write',
      handler: async (c) => {
        try {
          return c.json(await service.updateExercise(c.req.param('id') ?? '', await jsonBody(c)));
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'delete',
      path: '/admin/catalog/exercises/:id',
      permission: 'catalog:write',
      handler: async (c) => {
        try {
          return c.json(await service.deleteExercise(c.req.param('id') ?? ''));
        } catch (error) {
          return failure(error);
        }
      },
    },
  ];
}
