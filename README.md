# Workout

Offline-first workout app: Expo mobile app (local DB is source of truth), Hono API,
platform admin, and shared Zod contracts. Scaffold only — no feature implementation yet.

## Layout
- `apps/mobile` — Expo / React Native, tabs shell, local DB + sync folders
- `apps/server` — Hono user/public/sync API
- `apps/platform-admin` — Vite React admin shell
- `apps/platform-server` — Hono admin API (separate boundary, as in books)
- `packages/contracts` — Zod source of truth shared by all apps
- `packages/db` — Drizzle schema/migrations skeleton (sync columns)
- `packages/entitlements` — feature/limit evaluation, never plan names
- `packages/ui` — shared web UI for platform admin only
- `packages/utils` — small shared helpers

See `docs/spec.md`, `docs/architecture.md`, `docs/new-module.md`.
