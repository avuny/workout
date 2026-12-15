# Auth — spec

| | |
|---|---|
| Version | 1.1 · 2026-12-12 |
| Status | implemented on `dev` (Slice 1 core); extensions open |
| Owner | avuny |
| Slice / epic | Slice 1 · epic #2 (#3–#8) |
| Depends on | local DB foundation; email provider + Postgres (owner decisions) for production |
| Progress | [`PROGRESS.md`](./PROGRESS.md) · captures in [`captures/`](./captures/) |

## 0. Reading order for agents
Root `AGENTS.md`, `.agents/rules/` (incl. `60-module-docs.md`),
`docs/memory/board.md`, sync #18, then this file, then `PROGRESS.md`, then
the epic issue body and every comment on it.

## 1. Goals and non-goals
Sign-up, sign-in, sign-out and protected tabs a user can run end to end
(Slice 1). Non-blocking extensions after Slice 1: social sign-in (#4),
Instagram/Apple decision (#5), account linking (#6), guest mode (#7).
Admin auth is a separate boundary (platform-server), never mixed here.

## 2. Domain model and boundaries
Tier: domain (security/state) — contracts → service → repository → mobile.
Local DB (Drizzle + expo-sqlite) is the source of truth on device;
session/user tables with versioned migrations and sync columns; token
secrets in secure storage, never plain SQLite.

## 3. Lifecycle and status model
Register (unverified account usable locally) → email OTP verification →
protected tabs; sign-in by email or username; silent refresh rotates the
session; sign-out revokes server-side and explains the local-data effect;
an expired session never blocks offline use of local data.

## 4. Business rules
- R1 Credential errors are generic where they could leak account existence
  (sign-in); registration duplicate-email is explicit per #3.
- R2 Passwords: PBKDF2-HMAC-SHA256 hashes only, never logged or returned.
  Iterations are capped at 100,000, the Cloudflare Workers maximum
  (deriveBits throws above it; OWASP's 600,000 cannot run on the deployed
  platform and 500ed the first live signup on 15 Dec 2026). The stored
  format carries the count, so it can be raised with rehash-on-login if
  the platform limit moves.
  Verification/reset tokens and OTP codes: hashed only, expiring
  (books OTP logic: 6-digit, HMAC, 10-minute TTL, resend cooldown,
  attempt/send limits, en/ar errors).
- R3 Session refresh is rotation with compare-and-set revocation: the old
  token's row must transition to revoked before a new session is issued,
  so concurrent refreshes yield exactly one new session and 401 for the
  rest. Client refreshes proactively and on 401 (single-flight mutator,
  retry-original-once); refresh failure never gates offline local access.
- R4 The last remaining sign-in method cannot be unlinked (#6).
- R5 Features/limits are gated by entitlements, never plan names.
- Known residual risk: bearer-token reuse detection is not implemented —
  an already-rotated/revoked token is rejected but does not revoke the
  session family or alert. Family revocation on reuse is a follow-up
  before production.

## 5. Data design
Server `users`/sessions schema + migrations in `packages/db`; mobile
`users`/`sessions` tables, versioned migrations preserving data on
upgrade, sync columns (client UUID, `updated_at`, `deleted_at`).

## 6. Contracts and API
Contracts-first Zod schemas; Orval generated clients for mobile and
platform-admin; `GET /auth/me` validates the session; auth routes are
`OpenAPIHono`/`createRoute` with the contract schemas as route schemas
(#71 step 1), so the OpenAPI auth paths derive from the routes, and
route permissions are enforced in route middleware before validation;
production fails closed rather than silently using in-memory
repositories or a stub mailer.

## 10. Acceptance criteria
Fresh install → sign up → protected tabs → kill/relaunch → still signed
in → sign out → tabs unreachable → sign in → tabs again; wrong password
gives a generic error; offline relaunch keeps local access; upgrading
preserves local session/user data. Device kill/relaunch and
offline-relaunch frames are owed (see `PROGRESS.md`).

## 12. Decisions to preserve / open questions
- Email provider not configured: mailer port + honest stub. Real
  provider is an owner decision; UI never claims an email was sent when
  it was not.
- Postgres not provisioned: repository interface + in-memory
  implementation (dev/test only); Drizzle schema ready.
- Instagram/Apple decision (#5) before social sign-up (#4) is finalised.
- **Saved accounts (#26, P1-S2-T5, optional): in, identity only.** A
  previously used account is remembered locally by user id, email, username
  and last use, at most three, most recent first; the sign-in screen offers
  one tap to prefill the identifier and a local remove. No session token,
  password or other credential is stored per account, because sign-out
  revokes the session and clears the token in Slice 1: a token-per-account
  design would mean keeping a credential for an account the user signed out
  of, which is a security-model change and not part of this task.
- **Guest-to-account migration rule (#7), decided by the coordinator on 14 Dec 2026** and implemented in the claim path: guest rows are claimed by their existing client UUIDs with no re-keying; when both sides hold the same row, last write wins by `updated_at` and the losing value stays in the local history rather than being deleted; the same natural key on both sides keeps both rows, because a duplicate is recoverable and a deletion is not; the claim is one idempotent call that leaves the guest usable and retries on the next foreground if it fails; a guest runs on Free entitlements and a claim never grants above the account tier.
  Refinements that follow from that rule, recorded 14 Dec 2026 after the
  independent review of PR #35: only rows with no owner are the
  guest's (a shared device never sends a previous account's rows), every
  guest-owned table is claimed rather than exercises alone, so a guest's
  workouts and templates migrate with their exercises, and rows the server
  also ships (catalog exercises, example templates) are never claimed, the claimed rows carry the new
  owner locally so they stay visible, a row
  another account owns is reported per entry as `conflict` instead of
  failing the batch, and the ledger is unique on `(entity_type,
  client_id)` because a client UUID belongs to exactly one account.


- **Account linking (#6), 2026-12-15:** linking requires the signed-in
  account; a provider sign-in whose verified email matches an existing
  account prompts to link and never silently merges or creates a
  duplicate (board default #18 7726923070). Provider tokens are verified
  through a server-side verifier port that fails closed
  (`PROVIDER_NOT_CONFIGURED`) until #4/#5 and the owner's OAuth config
  exist. The last remaining sign-in method (password when set, plus
  linked providers) cannot be unlinked, enforced in the repository
  operation so parallel unlinks cannot remove the final two.
