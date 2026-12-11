import type { Context } from 'hono';
import { SlideServiceError, type SlideService } from '@avuny/workout-slides';
import type { RouteDef } from '../../route-builder';

/**
 * Admin slide API (Slice 2, #10). Every route declares the `slides:write`
 * permission from the shared catalog, so `registerRoutes` refuses to serve them
 * without an authenticate hook and rejects a principal that does not hold it.
 * That is the admin auth boundary's plug point: the boundary resolves the
 * principal, these routes never read a token themselves.
 */
function failure(error: unknown): Response {
  if (error instanceof SlideServiceError) {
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

export function adminSlideRoutes(service: SlideService): RouteDef[] {
  return [
    {
      method: 'get',
      path: '/admin/slides',
      permission: 'slides:write',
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
      path: '/admin/slides',
      permission: 'slides:write',
      handler: async (c) => {
        try {
          return c.json(await service.createSlide(await jsonBody(c)), 201);
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'patch',
      path: '/admin/slides/:id',
      permission: 'slides:write',
      handler: async (c) => {
        try {
          return c.json(await service.updateSlide(c.req.param('id') ?? '', await jsonBody(c)));
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'patch',
      path: '/admin/slides/:id/active',
      permission: 'slides:write',
      handler: async (c) => {
        try {
          return c.json(await service.setActive(c.req.param('id') ?? '', await jsonBody(c)));
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'post',
      path: '/admin/slides/reorder',
      permission: 'slides:write',
      handler: async (c) => {
        try {
          return c.json(await service.reorder(await jsonBody(c)));
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'post',
      path: '/admin/slides/image',
      permission: 'slides:write',
      handler: async (c) => {
        try {
          const form = await c.req.formData();
          const file = form.get('image');
          if (!(file instanceof File)) {
            return c.json(
              { error: { code: 'VALIDATION', message: 'An image file is required.' } },
              400,
            );
          }
          const stored = await service.uploadImage({
            bytes: await file.arrayBuffer(),
            mimeType: file.type,
            filename: file.name,
          });
          return c.json(stored, 201);
        } catch (error) {
          return failure(error);
        }
      },
    },
  ];
}
