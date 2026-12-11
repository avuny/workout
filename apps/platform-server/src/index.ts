import { Hono } from 'hono';
import { createDeps, type Deps, type ServerEnv } from './deps';
import { adminSlideRoutes } from './modules/slides/routes';
import { registerRoutes, type AuthVariables, type RegisterRoutesOptions } from './route-builder';

/**
 * Platform admin API. Its own auth boundary: it never accepts a mobile user
 * session (see docs/architecture.md). Until the admin identity store and its
 * sign-in land, no `authenticate` hook is passed, and every permissioned route
 * answers 403 "Permission enforcement is not configured" instead of serving
 * admin data to an anonymous caller.
 */
export function createApp(
  deps: Deps = createDeps(),
  options: RegisterRoutesOptions = {},
): Hono<{ Variables: AuthVariables }> {
  const app = new Hono<{ Variables: AuthVariables }>();
  app.get('/health', (c) => c.json({ ok: true }));
  registerRoutes(app, adminSlideRoutes(deps.slides), options);
  // Remaining admin modules (stubs): catalog, plans, overrides.
  return app;
}

// Build lazily from Worker bindings so `wrangler dev --var APP_ENV:development`
// reaches createDeps(); a deploy without APP_ENV fails closed on first request.
let workerApp: Hono<{ Variables: AuthVariables }> | null = null;
export default {
  fetch(request: Request, env: ServerEnv): Promise<Response> {
    workerApp ??= createApp(createDeps(env));
    return Promise.resolve(workerApp.fetch(request, env));
  },
};
