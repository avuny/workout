# slides

Onboarding slide domain, shared by both servers (Slice 2, #10).

- `service.ts` - `createSlideService`: rules, validation, the cache version. No HTTP.
- `repository.ts` - persistence port plus the dev/test in-memory implementation.
- `drizzle-repository.ts` - the Postgres implementation of the same port.
- `storage.ts` - image storage port, server-side type/size validation, local adapter.
- `repository-contract.ts` - the contract suite both repository implementations run.

## Tier note (declared deviation)

`apps/server/src/modules/slides/README.md` on the scaffold said "Tier: crud", and
`docs/new-module.md` says a CRUD module is a route file plus a service calling
Drizzle directly. This module keeps a repository port instead, for two reasons:
no database is provisioned in this environment, so a service bound straight to
Drizzle could not be run or tested at all; and the admin API and the public API
live in two different apps, so both need the same domain without importing each
other's code. The port is the smallest shape that keeps one implementation of
the rules and lets the in-memory one run today. When a database exists, the
Drizzle implementation is already written and joins the same contract suite.

The image storage provider is an owner decision. Nothing here names a bucket,
a key shape or a signed-URL scheme; the local adapter stands in until it is
decided, and it is bound only in a composition root.
