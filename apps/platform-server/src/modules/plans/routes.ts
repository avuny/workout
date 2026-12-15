import type { Context } from 'hono';
import type { RouteDef } from '../../route-builder';
import { PlanServiceError, type PlanService } from './service';

/**
 * Admin plans/limits API (#27) on the Slice 2 admin shell. Every route
 * declares `plans:write`, so registerRoutes refuses them without an
 * authenticate hook and rejects principals without the permission. Writes
 * record themselves in the audit trail through the builder's onMutation.
 */
function failure(error: unknown): Response {
  if (error instanceof PlanServiceError) {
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

export function adminPlanRoutes(service: PlanService): RouteDef[] {
  return [
    {
      method: 'get',
      path: '/admin/plans',
      permission: 'plans:write',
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
      path: '/admin/plans',
      permission: 'plans:write',
      handler: async (c) => {
        try {
          return c.json(await service.createPlan(await jsonBody(c)), 201);
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'patch',
      path: '/admin/plans/:id',
      permission: 'plans:write',
      handler: async (c) => {
        try {
          return c.json(await service.updatePlan(c.req.param('id') ?? '', await jsonBody(c)));
        } catch (error) {
          return failure(error);
        }
      },
    },
    {
      method: 'delete',
      path: '/admin/plans/:id',
      permission: 'plans:write',
      handler: async (c) => {
        try {
          return c.json(await service.deletePlan(c.req.param('id') ?? ''));
        } catch (error) {
          return failure(error);
        }
      },
    },
  ];
}
