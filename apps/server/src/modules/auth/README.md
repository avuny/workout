# auth (domain tier)
P1-S1-T1 email/password registration: `POST /auth/register`.
Contracts-first (`packages/contracts/src/auth.ts`), service rules in
`service.ts`, persistence behind `AuthRepository` (`repository.ts`),
routes via route-builder (`routes.ts`), wired in `src/deps.ts`.
Blockers: email provider stub, in-memory repository until Postgres is
provisioned — see `docs/modules/auth/spec.md`.
