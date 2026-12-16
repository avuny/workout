import type { AuditLog } from './log';
import type { RouteDef } from '../../route-builder';

/**
 * Admin audit API (#27). Read-only: the trail is written by the route builder
 * as a side effect of each successful mutation, never by a client.
 */
export function adminAuditRoutes(log: AuditLog): RouteDef[] {
  return [
    {
      method: 'get',
      path: '/admin/audit',
      permission: 'audit:read',
      handler: async (c) => c.json(await log.list()),
    },
  ];
}
