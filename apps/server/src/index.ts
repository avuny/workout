import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createDeps, type Deps, type ServerEnv } from './deps';
import { authRoutes, bearerToken } from './modules/auth/routes';
import { publicSlideRoutes } from './modules/slides/routes';
import { publicCatalogRoutes } from './modules/catalog/routes';
import { registerRoutes, type AuthVariables } from './route-builder';

export function createApp(deps: Deps = createDeps()): Hono<{ Variables: AuthVariables }> {
  const app = new Hono<{ Variables: AuthVariables }>();
  app.use('*', cors({ origin: ['http://localhost:8081', 'http://127.0.0.1:8081'] }));
  app.get('/health', (c) => c.json({ ok: true }));
  registerRoutes(app, authRoutes(deps.authService), {
    authenticate: async (c) => {
      const session = await deps.authService.authenticate(bearerToken(c));
      return session ? { userId: session.user.id, permissions: session.permissions } : null;
    },
  });
  registerRoutes(app, publicSlideRoutes(deps.slides));
  registerRoutes(app, publicCatalogRoutes(deps.catalog));
  // Remaining modules (stubs): sync, entitlements — see docs/spec.md.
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
