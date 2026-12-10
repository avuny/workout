import { Hono } from 'hono';
import { createDeps } from './deps';
const deps = createDeps(); void deps;
const app = new Hono();
app.get('/health', (c) => c.json({ ok: true }));
// Modules (stubs): auth, catalog, slides, sync, entitlements — see docs/spec.md.
export default app;
