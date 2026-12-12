# Architecture

Moved from avuny/books with enhancements; no web app, contracts kept.

## Apps
- mobile (Expo): local DB source of truth (`src/db`), sync engine (`src/sync`),
  features per tab, entitlements cache. Reads/writes local only.
- server (Hono): auth, public catalog/slides, sync push/pull, entitlements.
- platform-admin (Vite React): slides, catalog, plans, overrides shell.
- platform-server (Hono): admin API, separate auth boundary as in books; shares
  contracts/db/entitlements/slides, never user-session routes. `packages/slides` is a
  deliberate addition to that shared list (Slice 2): both servers need the same slide
  rules and neither may import the other app.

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

## Deliberate deviations from books (and why)
- No web app (spec); platform admin kept as the only web surface.
- CRUD/domain tiers instead of uniform layering: payment-term-style modules in books
  touched ~35 files; target here is under 10 for CRUD.
- Single composition root, route-builder, single-source errors/permissions, no
  barrels/tiny packages: less agent context load, fewer files to keep consistent.
- Agent files (.agents/rules, workflows, docs/memory, per-app AGENTS/README):
  books proved agents rediscover rules without them.
- Source-export workspace packages in scaffold: fewer build steps until needed.
