import { Hono } from 'hono';
import { createDeps, type Deps } from './deps';
import { authRoutes } from './modules/auth/routes';
import { registerRoutes } from './route-builder';

export function createApp(deps: Deps = createDeps()): Hono {
  const app = new Hono();
  app.get('/health', (c) => c.json({ ok: true }));
  registerRoutes(app, authRoutes(deps.authService));
  // Remaining modules (stubs): catalog, slides, sync, entitlements — see docs/spec.md.
  return app;
}

export default createApp();
