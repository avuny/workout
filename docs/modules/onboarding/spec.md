# Onboarding — spec

| | |
|---|---|
| Version | 1.0 · 2026-12-12 |
| Status | 2a public route and mobile cache; admin in review (PR #19) |
| Owner | agent-011 |
| Slice / epic | Slice 2 · epic #10 |
| Depends on | Slice 1; image storage provider + Postgres (owner decisions) |
| Progress | [`PROGRESS.md`](./PROGRESS.md) · captures in [`captures/`](./captures/) |

## 0. Reading order for agents
Root `AGENTS.md`, `.agents/rules/` (incl. `60-module-docs.md`),
`docs/memory/board.md`, sync #18, then this file, then `PROGRESS.md`, then
the epic issue body and every comment on it.

## 1. Goals and non-goals
Platform admin authors the onboarding carousel; the mobile login screen
shows it, cached locally so it still appears offline after one successful
fetch. The component also takes a bundled set for a cold first launch with no
network, but no bundled set ships in this slice (a content decision, section
12), so that case currently shows no carousel and the sign-in form stays
usable. Admin sign-up is a non-goal: admin accounts are seeded once.

## 2. Domain model and boundaries
Slides are CRUD tier, promoted only where rules require it: a shared
slides domain (`packages/slides`) with repository and image-storage
ports so provider/persistence choices stay open. Admin auth is its own
boundary (`admin_users`/`admin_sessions`), never a mobile user session.

## 3. Lifecycle and status model
Slide: created → active/inactive (deactivated, never hard-deleted, so a
mistake is reversible) → reordered as a full permutation in one call.
Published set version is a hash of exactly what the carousel receives.

## 4. Business rules
- R1 Contracts first: shapes, limits and error codes live in
  `packages/contracts`; nothing restates a limit locally.
- R2 Image type/size checked in admin for UX and again on the server
  before storage (PNG/JPEG/WebP, max 2 MB, max 10 slides).
- R3 Public slides API is cacheable: `ETag` is the version, matching
  `If-None-Match` gets `304`.
- R4 Admin routes sit behind `slides:write`; unconfigured admin auth
  fails closed. No default admin credentials; a half-seed refuses start;
  later boots never change an existing admin password.

## 6. Contracts and API
`GET /onboarding/slides` (public, ordered, version/ETag); platform-server
admin slide API: list/create/edit/activate/reorder/upload.

## 7. UI
Admin slides screen + sign-in; mobile swipe carousel with indicators and a
SQLite cache; admin changes appear after refresh. The bundled fallback exists
as a mechanism with no set shipped (section 12).

## 10. Acceptance criteria
Admin creates/reorders/deactivates a slide → relaunch mobile → carousel
matches; go offline after one successful fetch → the cached slides still show.
A first launch with no network shows no carousel until a bundled set is
supplied (section 12), and the sign-in form stays usable either way. Demo on
exact head; no stub admin/API left in the demo path.

## 12. Decisions to preserve / open questions
- Bundled fallback slides: no set ships in this slice, so a cold first launch
  with no network shows no carousel. Supplying the set (copy, and whether
  titles/subtitles are bilingual) is a content decision; do not invent slide
  text to fill it.
- Image storage provider: owner decision; stays behind the storage port,
  no bucket/key/signed-URL shape baked into the domain. In-memory
  `memory://` URLs are not production-ready.
- Postgres not provisioned: in-memory repositories mean an admin write
  is invisible to the public route and lost on restart.
- Bilingual slide title/subtitle: owner decision pending.
