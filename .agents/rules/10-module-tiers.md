# Module tiers
CRUD tier (reference data, no state machine): contracts file + route-builder route +
service calling Drizzle directly. No repository interface, mapper, error-map or
permissions file.
Domain tier (auth, sync, billing, entitlements, transactional): service + repository
+ integration tests. Justify domain tier in the PR body.
