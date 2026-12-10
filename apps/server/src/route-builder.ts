import type { Context, Hono } from 'hono';

/** Route declaration: method/path/permission/handler in one place. */
export interface RouteDef {
  method: 'get' | 'post' | 'patch' | 'delete';
  path: string;
  permission?: string;
  handler: (c: Context) => Response | Promise<Response>;
}

export const registerRoutes = (app: Hono, routes: RouteDef[]): void => {
  for (const route of routes) {
    app[route.method](route.path, route.handler);
  }
};
