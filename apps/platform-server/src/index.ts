import { Hono } from 'hono';
import { createDeps } from './deps';
const deps = createDeps(); void deps;
const app = new Hono();
app.get('/health', (c) => c.json({ ok: true }));
// Admin modules (stubs): slides, catalog, plans, overrides. Separate auth boundary.
export default app;
