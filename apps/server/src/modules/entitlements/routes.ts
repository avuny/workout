import type { Entitlements } from '@avuny/workout-contracts';
import type { Context } from 'hono';
import type { RouteDef } from '../../route-builder';
import { EntitlementsServiceError, type EntitlementsService } from './service';

/**
 * `GET /entitlements` (Slice 7, #15). Optional auth: no Authorization
 * header is a guest and gets the default plan; a header that does not
 * resolve to a session is 401 — never silently downgraded to guest,
 * so a client with an expired token refreshes instead of caching
 * Free entitlements. The ETag covers the resolved payload (minus
 * `issuedAt`), so a plan/override mutation (version bump), an
 * override expiring, or a different user all miss the cache; a
 * matching If-None-Match gets 304. Responses are `private`: one
 * user's entitlements must never be served to another from a cache.
 */
export function entitlementsRoutes(deps: {
  service: EntitlementsService;
  /** Resolves a bearer token to a user id, or null when invalid. */
  authenticate: (token: string) => Promise<string | null>;
}): RouteDef[] {
  return [
    {
      method: 'get',
      path: '/entitlements',
      handler: async (c: Context) => {
        const header = c.req.header('authorization');
        let userId: string | null = null;
        if (header !== undefined) {
          const token = header.replace(/^Bearer\s+/i, '').trim();
          userId = token ? await deps.authenticate(token) : null;
          if (!userId) {
            return c.json(
              { error: { code: 'UNAUTHORIZED', message: 'Sign in to continue.' } },
              401,
            );
          }
        }
        try {
          const body = await deps.service.getEntitlements(userId);
          const etag = etagFor(body);
          const headers = { etag, 'cache-control': 'private, no-cache' };
          if (c.req.header('if-none-match') === etag) {
            return c.body(null, 304, headers);
          }
          return c.json(body, 200, headers);
        } catch (error) {
          if (error instanceof EntitlementsServiceError) {
            return c.json(
              { error: { code: error.code, message: error.message } },
              error.status,
            );
          }
          throw error;
        }
      },
    },
  ];
}

/** Stable ETag over the payload identity; `issuedAt` is excluded. */
function etagFor(e: Entitlements): string {
  const identity = JSON.stringify([
    e.version,
    e.source,
    e.planId,
    e.features,
    e.limits,
    e.expiresAt,
  ]);
  let hash = 5381;
  for (let i = 0; i < identity.length; i++) {
    hash = ((hash << 5) + hash + identity.charCodeAt(i)) >>> 0;
  }
  return `"${e.version}-${hash.toString(36)}"`;
}
