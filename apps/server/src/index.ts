import { Hono } from 'hono';
import { createDeps, type Deps } from './deps';
import { authRoutes, bearerToken } from './modules/auth/routes';
import { registerRoutes, type AuthVariables } from './route-builder';

export function createApp(deps: Deps = createDeps()): Hono<{ Variables: AuthVariables }> {
  const app = new Hono<{ Variables: AuthVariables }>();
  app.get('/health', (c) => c.json({ ok: true }));
  registerRoutes(app, authRoutes(deps.authService), {
    authenticate: async (c) => {
      const session = await deps.authService.authenticate(bearerToken(c));
      return session ? { userId: session.user.id, permissions: session.permissions } : null;
    },
  });
  // Remaining modules (stubs): catalog, slides, sync, entitlements — see docs/spec.md.
  return app;
}

export default createApp();
