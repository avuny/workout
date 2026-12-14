# @avuny/workout-catalog

Slice 3 (#11) exercise catalog domain: seed v1, versioned delta since a
client version, and platform-admin create/update/delete service methods.
Public delta route lives in `apps/server/src/modules/catalog`; admin HTTP
routes wait for the Slice 2 admin shell/auth boundary (PR #19) — no
unauthenticated admin surface is exposed meanwhile. In-memory repository
is dev/test only, mirroring slides; Postgres binding waits on provisioning.
