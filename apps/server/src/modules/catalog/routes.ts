import type { Context } from 'hono';
import { CatalogServiceError, type CatalogService } from '@avuny/workout-catalog';
import type { RouteDef } from '../../route-builder';

/**
 * Public exercise catalog delta route (Slice 3, #11). No authentication:
 * the catalog is global, non-user data. Clients pass their stored
 * catalog version and apply upserts/tombstones locally; deltas never
 * carry custom rows, so custom exercises are untouched by construction.
 * ETag is the catalog version.
 */
export function publicCatalogRoutes(service: CatalogService): RouteDef[] {
  return [
    {
      method: 'get',
      path: '/catalog/exercises',
      handler: async (c: Context) => {
        try {
          const body = await service.deltaSince(c.req.query('sinceVersion') ?? 0);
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
          if (error instanceof CatalogServiceError) {
            return c.json({ error: { code: error.code, message: error.message } }, error.status);
          }
          throw error;
        }
      },
    },
  ];
}
