import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createDeps, type Deps, type ServerEnv } from './deps';
import { bearerToken, createAuthApp } from './modules/auth/routes';
import { publicSlideRoutes } from './modules/slides/routes';
import { publicCatalogRoutes } from './modules/catalog/routes';
import { entitlementsRoutes } from './modules/entitlements/routes';
import { createSyncApp } from './modules/sync/routes';
import { registerRoutes, type AuthVariables } from './route-builder';

export function createApp(deps: Deps = createDeps()): Hono<{ Variables: AuthVariables }> {
  const app = new Hono<{ Variables: AuthVariables }>();
  app.use(
    '*',
    cors({
      origin: ['http://localhost:8081', 'http://127.0.0.1:8081', ...deps.corsOrigins],
    }),
  );
  // Liveness + readiness: db is 'memory' locally, 'up'/'down' in
  // production (Neon ping). 503 when the database is unreachable so a
  // deploy smoke check cannot pass against a dead backend.
  app.get('/health', async (c) => {
    const db = await deps.checkDb();
    return c.json({ ok: db !== 'down', db }, db === 'down' ? 503 : 200);
  });
  // Auth and sync are on OpenAPIHono/createRoute (#71 step 1); the
  // remaining modules still register RouteDefs until their own step.
  app.route(
    '/',
    createAuthApp(deps.authService, async (c) => {
      const session = await deps.authService.authenticate(bearerToken(c));
      return session ? { userId: session.user.id, permissions: session.permissions } : null;
    }),
  );
  registerRoutes(app, publicSlideRoutes(deps.slides));
  registerRoutes(app, publicCatalogRoutes(deps.catalog));
  registerRoutes(
    app,
    entitlementsRoutes({
      service: deps.entitlements,
      authenticate: async (token) => {
        const session = await deps.authService.authenticate(token);
        return session ? session.user.id : null;
      },
    }),
  );
  app.route(
    '/',
    createSyncApp({
      service: deps.sync,
      authenticate: async (token) => {
        const session = await deps.authService.authenticate(token);
        return session ? session.user.id : null;
      },
    }),
  );
  return app;
}

// Build lazily from Worker bindings so `wrangler dev --var APP_ENV:development`
// reaches createDeps(). A misconfigured deploy fails loudly: the boot
// error names the missing variables (never values) in the response and
// the Worker log instead of a generic 500.
let workerApp: Hono<{ Variables: AuthVariables }> | null = null;
export default {
  fetch(request: Request, env: ServerEnv): Promise<Response> {
    try {
      workerApp ??= createApp(createDeps(env));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Server misconfigured.';
      console.error(message);
      return Promise.resolve(
        Response.json({ ok: false, error: message }, { status: 500 }),
      );
    }
    return Promise.resolve(workerApp.fetch(request, env));
  },
};
