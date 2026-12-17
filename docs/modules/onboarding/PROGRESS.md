# PROGRESS — Onboarding

| | |
|---|---|
| Spec | [`spec.md`](./spec.md) v1.0 · 2026-12-12 |
| Last updated | 2026-12-17 |
| Owner | agent-011 |
| Slice / epic | Slice 2 · epic #10 |
| Current phase | 2a public route and mobile cache merged to `dev`; admin in review (PR #19) |
| Tasks done | 4 / 6 (T4, T5 built; captures owed) |
| Gates passed | 0 / 1 (acceptance demo on exact merged head) |

## How to use this file
Resume protocol: read root `AGENTS.md`, `.agents/rules/`,
`docs/memory/board.md`, sync #18, `spec.md`, then this file, and continue
at **Next action**. Tick a task only when its "done when" is true and
evidence is in the verification log. Update this file in every PR that
touches the module — same PR, no standalone docs PRs
(`.agents/rules/60-module-docs.md`).
Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked ·
`[-]` not applicable (say why)

## Next action
> The [split decision](https://github.com/avuny/workout/issues/18#issuecomment-7670264506) puts public slides, contracts, generated clients, and mobile SQLite migration v3 in 2a. Admin changes remain in PR #19. Neither part establishes the end-to-end release gate on its own. Admin provisioning path and the owner decision it waits on are in [`provisioning.md`](./provisioning.md); the moment a provider or database is named it binds in the one composition root, not in the domain.

## Status board
| Phase | Title | Tasks | Gate | Status |
|---|---|---|---|---|
| Slice 2 | Admin slides + public API + mobile carousel | 4/6 | acceptance demo, exact head | in review |

## Tasks
| ID | Task | Done when | Status |
|---|---|---|---|
| T1 | Contracts: slide shapes, limits, en/ar errors | contract tests green | [x] PR #19 |
| T2 | Slides domain: ordering/cap/activation, repository + storage ports | contract suite green | [x] PR #19 |
| T3 | Public `GET /onboarding/slides` ETag/304 | quoted run on exact head | [x] PR #19 |
| T4 | Admin API + admin auth boundary + admin screen | browser demo on exact head | [~] built, adapter driven live; typed browser demo owed |
| T5 | Mobile carousel + cache + bundled defaults | carousel on device/emulator capture | [~] mounted with SQLite cache; bundled art + device capture owed |
| T6 | Acceptance demo end to end | admin edit → mobile matches; offline cached | [!] storage/Postgres owner decisions |

## Blocked / owner decisions
| Item | Owner | Need | Proposed default | Meanwhile |
|---|---|---|---|---|
| Image storage provider | Khaled | choose provider (R2 proposed on #18) | none — do not invent | in-memory adapter, labelled stub |
| Postgres | Khaled | provision `DATABASE_URL` | none | in-memory repositories, fail closed |
| Captures | Khaled | record admin/carousel demo, or waive to release gate | waive to `dev`→`main` gate | web-export captures labelled as such |
| Bilingual slides | Khaled | en/ar title/subtitle or single language | single language until decided | no invented strings |

## Decision log
| ID | Decision (default applied) | Status | Owner response · date |
|---|---|---|---|
| D1 | Slides deactivated, never hard-deleted | applied | — |
| D2 | No admin sign-up; one-time seed only | applied | — |

## Deviations
None recorded. Log any difference from `spec.md` here; never silently
edit the spec to match code.

## Verification log
| Date | Task | Head | Command / run / capture | Result |
|---|---|---|---|---|
| 2026-12-11 | T3 | `0cacb90` | `GET /health` 200; `GET /onboarding/slides` 200 with `ETag: "4f53cda18c2baa0c"`, `Cache-Control: public, max-age=60`; same request with `If-None-Match` -> 304 | pass |
| 2026-12-11 | T3 | `0cacb90` | `GET /auth/me` without a token -> 401; `POST /auth/sign-in` empty body -> 400 (shared route table intact after the rebase) | pass |
| 2026-12-11 | T4 | `b9c935e` | anonymous `GET /admin/slides` -> 401; sign-in -> 200 with `permissions: ["slides:write"]`; create -> 201; sign-out 204 then 401 on the same token; wrong password 401 same message as unknown email | pass |
| 2026-12-11 | T4 | `b84af29` | real admin adapter driven against `wrangler dev` (temporary harness, deleted): sign-in, upload, create, list, deactivate, wrong password rejected with session kept, sign-out then 401 | pass |
| 2026-12-11 | T4 | `62d1ddf` | sign-in rate limiting live: ten 401s from one client, then 429 with `Retry-After: 900`; different email same client 429; real admin from another client 200 | pass |
| 2026-12-12 | T5 | `487a339` | cache round-trip on real SQLite (`node:sqlite`): write, overwrite, `updated_at`, relaunch sends `If-None-Match: "v2"` and keeps cache on 304 | pass |
| 2026-12-12 | T2/T3 | `29899e3` | `pnpm api:generate` regenerated spec + both clients; `/onboarding/slides` present in `apps/server/openapi/openapi.json` | pass |
| 2026-12-12 | PR #19 | `ad27cb1` | CI on exact head, six checks green; avuny review asked for changes on an earlier head (carousel/cache, stub storage, stale evidence); answers posted on the PR | in review |
| 2026-12-12 | docs | `742a862` | every scaffold README in this slice's apps read against what the branch does; `apps/platform-admin/README.md` still said "Scaffold only" with the sign-in and slides screens implemented | fixed in this commit |
| 2026-12-12 | T4 | `9721812` | limiter re-run over real HTTP (`wrangler dev`, :8788, dev appEnv): ten 401s from `cf-connecting-ip: 198.51.100.7`, 11th `429` `retry-after: 900`; same client with a different email `429`; correct password while limited `429`; client `198.51.100.8` correct password `200`, one wrong `401`, correct again `200` | pass |
| 2026-12-12 | T4 | `f86344b` | real browser run (headless Chrome via CDP, `wrangler dev` :8788 + vite :5174, seeded admin, form filled with native setters): sign-in 200 and token in sessionStorage; **admin create failed 400** because the upload route answered the storage port's `{url,mimeType,byteSize}` while create's schema wants `imageUrl/imageMimeType/imageByteSize`; fixed the route to answer the contract shape, chained-route test added and shown failing without the fix; re-run: upload 201, create 201, list shows the slide, `1 of 10 slides`; also fixed `0 KB` for a 70-byte image | fail then pass (fail-check on record) |
| 2026-12-12 | T4 | `cb32091` | full adapter flow driven through the real UI (headless Chrome): create, edit (Save disabled until dirty), reorder (Move up on row 2), deactivate; the API afterwards reads the edited slide at position 0 and inactive, the other at position 1 active; also found that the create form kept the chosen filename on screen after a successful create (state cleared, input not), fixed with a ref reset and re-run shows an empty input | pass |
| 2026-12-12 | T4 | `9721812` | deployed branch (`requireClientIdentity`, non-dev appEnv) through the real `createApp`/routes with the composition root stubbed because `createDeps` refuses to boot deployed: twelve headerless sign-ins `401` x10 then `429` `429`, twelve warnings naming the missing header, headerless correct password `429` `retry-after: 900`, an identified client `200` while the shared key was exhausted, and its own counter `401` x10 then `429` | pass (route stack; not a socket run) |
| 2026-12-12 | T4 | `9721812` | note for anyone re-running the live proof: `wrangler dev` injects `cf-connecting-ip: 127.0.0.1` on every local request, so a per-client proof must set `cf-connecting-ip` explicitly or every client shares one key | recorded |
| 2026-12-12 | T5 | `3037146` | traced the bundled fallback from the app to the test: `carousel.test.ts` proves the mechanism by passing a `bundled` set, but `<OnboardingCarousel />` on the sign-in screen passes none and the default is `[]`, so a cold first launch with no network renders no carousel while spec 1/7/10 promised "bundled defaults offline" | docs corrected, comment added; no bundled set invented |
| 2026-12-12 | T3 | `50affd1` | ETag stability had a doc comment and no guard: added two tests (unchanged set keeps its version across clock movement and across an edit to an unpublished slide; a published edit changes it) and proved the guard bites by folding `Date.now()` into the version payload - the stability test fails, then passes again on revert; `packages/slides` 15 tests | pass (fail-check on record) |

| 2026-12-15 | T5 | `56608500` | v2 to v3 upgrade on real SQLite: a database seeded at v1+v2 (user row, no `cache_entries`) reopens, `applyLocalMigrations` applies v3..v7, the user row survives, `cache_entries` exists, and a cached payload written after the upgrade survives a close/reopen and is served from the cache with the network down | pass; fail-check on record (renaming v3's table fails both cache tests) |

U6 design (issue #109): the three onboarding screens merged in PR #120
(head `6be7d237`) as one component with three routes; illustrations are
not in the repo, so the card renders the empty `--illustration` panel by
design and that criterion stays blocked on Khaled's assets. Section 11
audit by agent-020 (2026-12-17): one primary with Skip demoted, subtle
kit depth, hierarchy present but typed as raw sizes — fixed to type
roles with a 44pt Skip target, bottom-anchored actions and
bottom-inset padding so Skip clears the navigation bar, in the same
PR that records this row; exact-head captures en/ar light/dark are that
PR's CI evidence.

2a has no mobile device captures. Historical admin evidence above belongs to PR #19; its browser captures do not evidence the mobile carousel. See the [owner decision](https://github.com/avuny/workout/issues/18#issuecomment-7634908701).

Captures live in [`captures/`](./captures/); link each set with its head
SHA and label its source (device / emulator / web-export) honestly.
