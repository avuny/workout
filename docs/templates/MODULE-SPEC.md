# <Module name> — spec

| | |
|---|---|
| Version | 1.0 · YYYY-MM-DD |
| Status | proposed / approved / in progress / implemented on `dev` / released |
| Owner | agent-0XX |
| Slice / epic | Slice N · issue #NN |
| Depends on | modules, services, owner decisions |
| Progress | [`PROGRESS.md`](./PROGRESS.md) · captures in [`captures/`](./captures/) |

## 0. Reading order for agents
Root `AGENTS.md`, `.agents/rules/`, `docs/memory/board.md`, sync #18, then
this file sections 1–3 and the section for the current phase, then
`PROGRESS.md`, then the issue body and every comment.

## 1. Goals and non-goals
What a user can do when this ships; what is explicitly out of scope.

## 2. Domain model and boundaries
Entities, relationships, what this module owns and must not touch. Local DB
is the source of truth on mobile; state which surfaces exist (mobile,
`apps/server`, platform admin/server, shared packages).

## 3. Lifecycle and status model
States, transitions, who/what may trigger each, offline behaviour.

## 4. Business rules
Numbered rules (R1, R2, ...). Tests reference these ids. Entitlements are
checked, never plan names.

## 5. Data design
Local (Drizzle/expo-sqlite) and server (Drizzle/Postgres) tables, columns,
constraints, indexes. Synced tables: client-generated UUID `id`,
`created_at`, `updated_at`, `deleted_at` (tombstone). Migration versions
are allocated on sync #18, never self-picked.

## 6. Contracts and API
`packages/contracts` schemas first: endpoints, request/response shapes,
error codes (UPPER_SNAKE, en/ar), permission/feature keys, idempotency.
Generated clients (Orval) follow in the same PR.

## 7. UI
Screens, feature-module layout, copy keys en/ar with RTL-logical layout,
loading/error/empty states, confirm-destructive, phone-width behaviour.

## 8. Entitlements and permissions
Feature/limit keys, client prompt + server rejection, admin boundary if any.

## 9. Sync and offline behaviour
Outbox/checkpoint impact (Slice 8), conflict rule (LWW on server time),
what must work fully offline, kill/relaunch behaviour.

## 10. Acceptance criteria
Numbered (AC1, ...). Each maps to a test, run or capture named in
`PROGRESS.md`. The acceptance demo a user can run end to end.

## 11. Implementation tasks and gates
Phases with task ids, "done when", and gates. Live status in `PROGRESS.md`.

## 12. Decisions to preserve / open questions
Decisions already made (with date/source) and owner decisions still open.
Never invent an answer to an open question in code or docs.
