# Decisions

Newest first. Each entry: decision, date, source. A decision whose source
cannot be found does not count.

- **Agent files completed, not stubs.** 2026-12-10, owner direction: root and
  per-app `AGENTS.md`, `.agents/rules/*`, `.agents/workflows/new-module.md`
  and `docs/memory/*` carry full operational content from the scaffold PR.
- **Better structure, not a blind copy of books.** 2026-12-10, owner
  direction: keep contracts/services/tenant scoping; add CRUD vs domain
  module tiers, one composition root per server, route-builder helper,
  single-source error codes, catalogue-driven permissions, no barrels or
  tiny packages. No consumer web app; contracts kept.
- **Admin API is a separate app.** 2026-12-10, scaffold: platform-admin +
  platform-server own slides/catalog/plans/overrides with an auth boundary
  separate from user auth.
- **Local DB is mobile truth.** Spec principle: background sync only when
  entitled; client UUIDs; `updated_at`/`deleted_at` on synced tables;
  last-write-wins on server time; deletes as tombstones.
- **Entitlements, never plan names.** Spec principle: features/limits are
  evaluated through entitlements on client and server.
- **pnpm build scripts approved in workspace.** 2026-12-10, CI fix:
  `allowBuilds: esbuild: true, workerd: false` in `pnpm-workspace.yaml`;
  without it pnpm 11 fails install with `ERR_PNPM_IGNORED_BUILDS`.

Open, not decided (see `docs/spec.md`): Instagram vs Apple sign-in, billing
provider, guest/account merge winner, Free-tier export, custom-exercise and
history limits.
