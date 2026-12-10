# Architecture

Moved from avuny/books with enhancements; no web app, contracts kept.

## Apps
- mobile (Expo): local DB source of truth (`src/db`), sync engine (`src/sync`),
  features per tab, entitlements cache. Reads/writes local only.
- server (Hono): auth, public catalog/slides, sync push/pull, entitlements.
- platform-admin (Vite React): slides, catalog, plans, overrides shell.
- platform-server (Hono): admin API, separate auth boundary as in books; shares
  contracts/db/entitlements, never user-session routes.

## Enhancements vs books
- Module tiers: CRUD (route-builder + service, Drizzle direct, no repository/mapper/
  error-map ceremony) vs domain (auth/sync/billing/entitlements: full layering).
- One composition root per server (`createDeps`), no per-module deps.ts/Proxy.
- Route-builder helper: method/path/schema/permission/handler in one declaration.
- Error codes single-sourced in contracts; HTTP mapping generated from them.
- Permissions from one catalog in contracts; no per-module permission files.
- No barrels except package entry points; no tiny packages (zod/logger/i18n folded
  into utils/contracts).
- Source-export workspace packages in scaffold; build step added when needed.

## Kept from books
Contracts-as-source-of-truth (Zod → validation/OpenAPI/client), Drizzle + migrations,
tenant/user scoping on every query, typed errors, locale parity, CI change tiers.
