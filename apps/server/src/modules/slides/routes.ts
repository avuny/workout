import type { Context } from 'hono';
import type { RouteDef } from '../../route-builder';
import type { SlideService } from './service';

/**
 * Public onboarding slides route (Slice 2, #10). No authentication: it serves the
 * published carousel to the mobile app. The ETag comes from the service version,
 * so a reorder or an activation invalidates the client cache without an app release.
 *
 * Not registered in apps/server/src/index.ts yet — the route table belongs to the
 * Slice 1 work until it merges. Registration is one line there.
 */
export function publicSlideRoutes(service: SlideService): RouteDef[] {
  return [
    {
      method: 'get',
      path: '/onboarding/slides',
      handler: async (c: Context) => {
        const body = await service.listPublic();
        const etag = `"${body.version}"`;
        const headers = { etag, 'cache-control': 'public, max-age=60' };
        if (c.req.header('if-none-match') === etag) {
          return c.body(null, 304, headers);
        }
        return c.json(body, 200, headers);
      },
    },
  ];
}
