# plans
Plans/limits admin (#27): list/create/edit/deactivate plan definitions
against `apps/platform-server` `/admin/plans` (`plans:write`). `api.ts` is
the port, `use-plans.ts` the controller (mutations re-read the list + config
version), `plans-screen.tsx` the screen. A blank limit is unlimited (null);
enforcement gates on features/limits, never the slug. Exactly one active
plan is the default guests get; the server enforces it and the screen only
offers moves that keep it true. User overrides are a separate stub.
