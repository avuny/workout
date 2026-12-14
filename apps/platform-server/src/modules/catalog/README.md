# catalog
Admin exercise-catalog API (Slice 3, #11): `GET/POST /admin/catalog/exercises`,
`PATCH/DELETE /admin/catalog/exercises/:id`, all behind `catalog:write` on the
Slice 2 admin auth boundary. Rules live in `@avuny/workout-catalog`; mutations
bump the catalog version so edits/deletes arrive in the public delta.
Dev/test repository is the seeded in-memory one (see `src/deps.ts`); the
Postgres binding is an owner decision, shared with the public catalog route.
