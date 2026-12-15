# overrides

Per-user entitlement overrides admin screen (#15 slices 4–5). `api.ts` is
the port the screen needs; the HTTP adapter in `src/api/admin-client.ts`
implements it against `apps/platform-server` behind `users:override`.
`overrides-screen.tsx` lists grants (filterable by user id), creates a
grant (optional plan from the active plans list, per-limit overrides —
blank leaves the plan value, "unlimited" grants null — and a mandatory
future expiry), edits or revokes a grant (revoke confirms first), and
previews the effective entitlements the server resolves for a user
before saving. Every mutation re-reads the list; nothing is optimistic.
The store behind the API is in memory until the shared database binding
lands, so grants do not yet reach phones.
