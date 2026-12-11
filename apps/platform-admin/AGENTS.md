# apps/platform-admin — agent guide

Vite + React admin web app. Everything configurable lives here: onboarding
slides, exercise catalog, plans/features/limits, user plan overrides.

## Read first
Root `AGENTS.md`, `docs/spec.md` (Phase 3 + platform admin scope), this app's
`README.md`.

## Layout
- `src/features/slides|catalog|plans|overrides/` — one folder per admin
  surface, colocated screens/hooks. Shared primitives come from
  `packages/ui`; API types come from `packages/contracts` only.
- Talks only to `apps/platform-server`. Never call the user API, never reuse
  user auth state; admin session is separate.

## Rules
- Slide management: create/edit/reorder/activate/deactivate; image upload
  validates type and size before sending.
- Catalog editing versions the catalog; changes reach mobile as deltas and
  must never overwrite custom exercises (server enforces; UI must not imply
  otherwise).
- Plans are data: features on/off, limits numeric, versioned, effective
  without an app release. The UI edits plan definitions; it never hard-codes
  feature behaviour.
- Overrides grant a plan or custom limit to one user with an expiry date;
  show current effective entitlements before saving.
- Destructive actions confirm; validation errors come from contract schemas,
  rendered next to the field.
- Commands: `pnpm --filter @avuny/workout-platform-admin dev|typecheck|test|lint`
  (dev server :5174).
- Evidence for UI changes: captures from the exact commit.

## Web-pattern rules (books apps/web/AGENTS.md, adapted)
Feature modules as mobile: api/hooks/components/screens/lib/locales,
only `api/` imports the generated client, pure views + containers,
callbacks not navigation, en/ar parity + RTL, semantic tokens,
loading/error/empty, confirm destructive, mutations invalidate list
(+detail) queries, admin permission gating cosmetic (server enforces).
