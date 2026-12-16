import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createDeps, isLocalEnv, type Deps, type ServerEnv } from './deps';
import { adminAuthRoutes, adminBearerToken } from './modules/admin-auth/routes';
import { InMemoryAdminSignInRateLimiter } from './modules/admin-auth/rate-limit';
import { adminAuditRoutes } from './modules/audit/routes';
import { adminCatalogRoutes } from './modules/catalog/routes';
import { adminOverrideRoutes } from './modules/overrides/routes';
import { adminPlanRoutes } from './modules/plans/routes';
import { adminSlideRoutes } from './modules/slides/routes';
import { registerRoutes, type AuthVariables, type RegisterRoutesOptions } from './route-builder';

/**
 * Admin app origins allowed to call this API. Local dev is the Vite server; a
 * deployed admin host is added through `ADMIN_ORIGINS` (comma-separated) rather
 * than defaulted to anything permissive.
 */
const ADMIN_ORIGINS = [
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  ...(globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.ADMIN_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean) ?? [],
];

/**
 * Platform admin API. Its own auth boundary: admin accounts and admin session
 * tokens only, never a mobile user session (see docs/architecture.md).
 */
export function createApp(
  deps: Deps,
  options: RegisterRoutesOptions = {},
): Hono<{ Variables: AuthVariables }> {
  const app = new Hono<{ Variables: AuthVariables }>();
  // The admin app is a separate origin (Vite dev server on 5174, or the deployed
  // admin host). Sign-in and every write carry JSON plus an Authorization header,
  // so the browser preflights them; without this the admin UI cannot call the API
  // at all, whatever the route table says.
  app.use(
    '*',
    cors({
      origin: ADMIN_ORIGINS,
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['authorization', 'content-type'],
      maxAge: 600,
    }),
  );
  app.get('/health', (c) => c.json({ ok: true }));
  const authenticate =
    options.authenticate ?? ((c: Parameters<typeof adminBearerToken>[0]) => deps.adminAuth.authenticate(adminBearerToken(c)));
  registerRoutes(
    app,
    adminAuthRoutes(deps.adminAuth, {
      limiter: new InMemoryAdminSignInRateLimiter(),
      requireClientIdentity: !isLocalEnv(deps.appEnv),
    }),
    { authenticate },
  );
  // Every permissioned write below records itself in the audit trail (#27):
  // the builder calls onMutation only after a successful handler, so a refused
  // write leaves no entry and a new write route cannot forget to add one.
  const onMutation = async (record: Parameters<NonNullable<RegisterRoutesOptions['onMutation']>>[0]) => {
    try {
      await deps.audit.record(record);
    } catch (error) {
      // The mutation is already committed; failing the response now would make
      // the client retry a change that landed. Audit loss is logged, not hidden.
      console.error(
        '[platform-server] audit record failed:',
        error instanceof Error ? error.message : 'unknown error',
      );
    }
  };
  registerRoutes(app, adminSlideRoutes(deps.slides), { authenticate, onMutation });
  registerRoutes(app, adminCatalogRoutes(deps.catalog), { authenticate, onMutation });
  registerRoutes(app, adminPlanRoutes(deps.plans), { authenticate, onMutation });
  registerRoutes(app, adminOverrideRoutes(deps.overrides), { authenticate, onMutation });
  registerRoutes(app, adminAuditRoutes(deps.audit), { authenticate });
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
