# apps/mobile — agent guide

Expo / React Native. Offline-first: the local SQLite database is the source
of truth; sync runs in the background and only when entitled.

## Read first
Root `AGENTS.md`, `docs/spec.md` (Phase 1–2), this app's `README.md`, and
`.agents/rules/30-sync-entitlements.md`.

## Layout
- `app/(tabs)/` — Profile, History, Workout, Exercises, Measure. Tab state is
  preserved across switches; empty states on fresh install.
- `src/features/<module>/` — feature modules, same pattern as books
  `apps/web/src/features` (owner direction 2026-12-11): `api/` generated-
  client calls + validation, `hooks/`, `components/`, `screens/`, `lib/`
  pure/local-DB logic, `locales/` en/ar when i18n lands, tests colocated
  beside the code they cover, and an `index.ts` public surface. Routes in
  `app/` stay thin re-exports/guards; screens and logic live in the module.
  Cross-feature access goes through the other module's `index.ts`, `src/db`
  or contracts — never deep imports into another module's internals.
- `src/db/` — local schema and versioned migrations. Upgrades keep data.
- `src/sync/` — outbox/change tracking, push/pull engine, conflict handling.
- `src/entitlements/` — cached entitlements, grace period, limit checks.

## Rules
- Every screen reads/writes the local DB. No screen awaits the network.
- Guest mode works fully locally; guest data migrates into the account on
  sign-up. An expired session never blocks offline use.
- Tokens live in secure storage (expo-secure-store), refreshed silently.
  Sign-out explains local-data consequences before confirming.
- Exercise images are fetched on demand and cached on disk with an LRU size
  cap; placeholder offline/while loading. Never bundle catalog images.
- Set inputs match exercise type (weight/reps, bodyweight, assisted,
  duration, distance combinations from contracts enums).
- Rest timer starts when a set is marked complete; previous values from the
  last workout of that exercise show as hints.
- Minimized workout bar stays visible on every tab and reopens the workout
  where the user left off. Relaunch restores the active workout.
- Limit/feature gates read the entitlement cache, never plan names; blocked
  creation shows an upgrade prompt. Guests get Free entitlements.
- Commands: `pnpm --filter @avuny/workout-mobile dev|typecheck|test|lint`.
- Evidence for UI changes: captures from the exact commit, light/dark where
  the change is visual. A green capture job with captures skipped is not
  evidence.

## Web-pattern rules (books apps/web/AGENTS.md, adapted)
Pure views take `copy` + data; containers/screens own data, translation
and error state. Only `features/<module>/api/` imports the generated
client. Features expose callbacks; routes decide navigation. No raw
colours (semantic tokens), RTL-logical layout, en/ar key parity when
i18n lands, loading/error/empty on every screen, confirm destructive
actions, entitlement gating is cosmetic (server enforces), tests beside
pure lib/api code.
