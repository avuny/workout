import type { Hono } from 'hono';
/** CRUD-tier route declaration: method/path/permission/handler in one place. */
export interface RouteDef { method: 'get'|'post'|'patch'|'delete'; path: string; permission?: string; handler: (c: never) => Response | Promise<Response>; }
export const registerRoutes = (app: Hono, routes: RouteDef[]) => { void app; void routes; /* stub */ };
