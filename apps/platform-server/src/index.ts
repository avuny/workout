import { Hono } from 'hono';
import { createDeps, type Deps, type ServerEnv } from './deps';
import { adminAuthRoutes, adminBearerToken } from './modules/admin-auth/routes';
import { adminSlideRoutes } from './modules/slides/routes';
import { registerRoutes, type AuthVariables, type RegisterRoutesOptions } from './route-builder';

/**
 * Platform admin API. Its own auth boundary: admin accounts and admin session
 * tokens only, never a mobile user session (see docs/architecture.md).
 */
export function createApp(
  deps: Deps,
  options: RegisterRoutesOptions = {},
): Hono<{ Variables: AuthVariables }> {
  const app = new Hono<{ Variables: AuthVariables }>();
  app.get('/health', (c) => c.json({ ok: true }));
  const authenticate =
    options.authenticate ?? ((c: Parameters<typeof adminBearerToken>[0]) => deps.adminAuth.authenticate(adminBearerToken(c)));
  registerRoutes(app, adminAuthRoutes(deps.adminAuth), { authenticate });
  registerRoutes(app, adminSlideRoutes(deps.slides), { authenticate });
  // Remaining admin modules (stubs): catalog, plans, overrides.
  return app;
}

/** Builds the app from bindings; seeding happens inside `createDeps`. */
export async function createAppFromEnv(
  env: ServerEnv | undefined = undefined,
): Promise<Hono<{ Variables: AuthVariables }>> {
  return createApp(await createDeps(env));
}

// Build lazily from Worker bindings so `wrangler dev --var APP_ENV:development`
// reaches createDeps(); a deploy without APP_ENV fails closed on first request.
let workerApp: Hono<{ Variables: AuthVariables }> | null = null;
export default {
  async fetch(request: Request, env: ServerEnv): Promise<Response> {
    workerApp ??= await createAppFromEnv(env);
    return workerApp.fetch(request, env);
  },
};
