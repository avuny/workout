import type { Permission } from '@avuny/workout-contracts';
import type { Context, Hono } from 'hono';

/** Authenticated principal resolved before a permissioned handler runs. */
export interface AuthPrincipal {
  userId: string;
  permissions: Permission[];
}

export type AuthVariables = { auth: AuthPrincipal };

/** Route declaration: method/path/permission/handler in one place. */
export interface RouteDef {
  method: 'get' | 'post' | 'patch' | 'delete';
  path: string;
  permission?: Permission;
  handler: (c: Context<{ Variables: AuthVariables }>) => Response | Promise<Response>;
}

/** A mutation that actually happened: the handler returned a non-error status. */
export interface MutationRecord {
  principal: AuthPrincipal;
  method: 'post' | 'patch' | 'delete';
  /** Route pattern as declared, not the concrete URL. */
  path: string;
}

export interface RegisterRoutesOptions {
  /**
   * Resolves the caller from the request (e.g. bearer session token).
   * Required whenever any route declares a permission; without it those
   * routes fail closed instead of running unprotected.
   */
  authenticate?: (c: Context) => Promise<AuthPrincipal | null>;
  /**
   * Called after a permissioned write succeeds, with the acting principal and
   * the route pattern. The audit trail (#27) is built on this, so a new admin
   * write route records itself without opting in.
   */
  onMutation?: (record: MutationRecord) => void;
}

export const registerRoutes = (
  app: Hono<{ Variables: AuthVariables }>,
  routes: RouteDef[],
  options: RegisterRoutesOptions = {},
): void => {
  for (const route of routes) {
    app[route.method](route.path, async (c) => {
      let principal: AuthPrincipal | undefined;
      if (route.permission) {
        if (!options.authenticate) {
          return c.json(
            { error: { code: 'FORBIDDEN', message: 'Permission enforcement is not configured.' } },
            403,
          );
        }
        principal = (await options.authenticate(c)) ?? undefined;
        if (!principal) {
          return c.json({ error: { code: 'UNAUTHORIZED', message: 'Sign in to continue.' } }, 401);
        }
        if (!principal.permissions.includes(route.permission)) {
          return c.json(
            { error: { code: 'FORBIDDEN', message: 'You do not have permission to do that.' } },
            403,
          );
        }
        c.set('auth', principal);
      }
      const response = await route.handler(c);
      if (
        options.onMutation &&
        principal &&
        route.method !== 'get' &&
        response.status < 400
      ) {
        options.onMutation({ principal, method: route.method, path: route.path });
      }
      return response;
    });
  }
};
