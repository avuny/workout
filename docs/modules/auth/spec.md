# Auth module — spec

Scope: identity, sessions, guest mode (Phase 1 Slices 1–2, epic #2).
Tier: domain (security/state) — contracts → service → repository → mobile.

## Invariants
- Local DB is the source of truth; an unverified account and an expired
  session never block offline use of local data.
- Features/limits are gated by entitlements, never plan names.
- Credential errors are generic where they could leak account existence
  (sign-in); registration duplicate-email is explicit per P1-S1-T1.
- Passwords: PBKDF2-HMAC-SHA256 hashes only, never logged or returned.
  Verification/reset tokens: SHA-256 hashes only, expiring.
- The last remaining sign-in method cannot be unlinked (#6).
- Admin auth is a separate boundary (platform-server), never mixed here.

## Open blockers / decisions
- Email provider not configured: `VerificationMailer` port + stub in
  `apps/server/src/deps.ts`. Real provider is an owner decision.
- Postgres not provisioned: `AuthRepository` interface + in-memory
  implementation (dev/test only); `users` schema/migration in packages/db
  ready for the Drizzle implementation.
- Instagram/Apple decision (#5) before social sign-up (#4) is finalised.
