# audit

Audit panel (#27) over `GET /admin/audit` on `apps/platform-server`. `api.ts`
is the port, `use-audit.ts` the controller, `audit-screen.tsx` the screen.
`src/api/admin-client.ts` implements the port.

Read-only: the server writes the trail as a side effect of every successful
permissioned admin mutation, so this feature has no write path and cannot add
an entry.

What the screen says, and why:

- **Newest first**, one row per entry: when, action, resource, the first 8
  characters of `resourceId` (the record touched), the route pattern, and the
  acting admin's id prefix. Full ids are not shown because they are long and
  not clickable yet; the API carries them in full.
- **`total` versus the window.** The endpoint returns the newest `limit`
  entries and counts everything recorded (the trail persists in Postgres
  when `DATABASE_URL` is bound, #27 gap 7), so the screen states how many
  older entries sit beyond the window rather than implying it shows the
  whole history. There is no `?limit=` or paging yet: `limit` in the
  response is the server's window, not a request parameter.
- **403 is named, not generic.** An admin without `audit:read` sees that the
  permission is missing, which is different from a request that failed.
