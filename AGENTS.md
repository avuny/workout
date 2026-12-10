# AGENTS.md

- Read `docs/spec.md` and `docs/architecture.md` before typing.
- Contracts (`packages/contracts`) are the source of truth; server, mobile and admin consume them.
- Local DB is the mobile source of truth; sync is background, entitlement-gated.
- Check features/limits through entitlements, never hard-coded plan names.
- Module tiers: CRUD modules stay thin (route-builder + service, Drizzle direct);
  domain modules (auth, sync, billing, entitlements) get full service/repository layering.
  See `docs/new-module.md`.
- One composition root per server app (`src/deps.ts` factory); no per-module deps/Proxy.
- No barrel files except package entry points.
