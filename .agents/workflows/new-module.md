# New module (scaffold-driven, short)
1. Tier? CRUD or domain (see rules/10).
2. Contracts: one file in packages/contracts/src/<module>.ts.
3. DB schema with sync columns if synced.
4. Server route(s) via route-builder; wire in src/deps.ts only.
5. Mobile/admin feature folder, colocated.
6. Tests + docs/spec update if behaviour changes.
Target: CRUD module in under 10 touched files.
