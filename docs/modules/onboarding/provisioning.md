# Onboarding slides — what provisioning changes

Slice 2 (epic #10). Three owner decisions stand between this branch and the
epic's demo. This page is what each one is, what it changes in code, and what
becomes demonstrable afterwards, so the decision is an action rather than a
research task. Nothing here is done: every item is still bound to a local
implementation.

## 1. A database (`DATABASE_URL`)

**Today:** both servers bind `InMemorySlideRepository`. They are separate
processes, so a slide created through the admin API is invisible to the mobile
API's public route, and both lose their data on restart.

**Already written:** `packages/slides/src/drizzle-repository.ts` implements the
same `SlideRepository` port, and `packages/slides/src/repository-contract.ts`
is the suite it must pass. The schema is in `packages/db/src/schema/slides.ts`.

**Migrations already written:** `packages/db/migrations/0002_onboarding_slides.sql`
and `0003_admin_auth.sql`. They are not executed in this environment (there is no
Postgres server here, only client tools), so the database step is also the first
time they run. Numbers are allocated on #18 (0002 and 0003 confirmed there),
never picked in a slice.

**What changes:** in `apps/server/src/deps.ts` and
`apps/platform-server/src/deps.ts`, replace `new InMemorySlideRepository()` with
the Drizzle implementation bound to the connection from `DATABASE_URL`, and add
`runSlideRepositoryContract('postgres', ...)` to the suite so the same tests run
against the real database. Nothing else in either server changes.

**Then demonstrable:** an admin write appears on the public route, and the
version/ETag changes when it does.

**Admin accounts** ride the same decision: `admin_users` and `admin_sessions`
exist in `packages/db` and the in-memory repository has no Drizzle twin yet.
Writing that twin is part of this step, and it is the reason admin sign-in does
not survive a restart today.

## 2. An image storage provider

**Today:** `InMemorySlideImageStorage` returns `memory://slides/<id>` URLs, which
the app cannot fetch. Uploads are validated for type, size and file signature,
then dropped on the floor.

**What changes:** one implementation of `SlideImageStorage`
(`packages/slides/src/storage.ts`) — `put` returns a public URL, `remove` deletes
the object — bound in `apps/platform-server/src/deps.ts`. No bucket name, key
shape or signed-URL scheme is baked into the domain today, and none should be
added anywhere but that implementation.

**Then demonstrable:** the admin uploads an image, the URL in the public payload
renders in the carousel.

## 3. Three captures that need a device and a person

- #9's relaunch and offline-relaunch frames.
- The carousel on a device, and offline with cached slides (no bundled set
  ships in this slice, so a cold first launch with no network shows none; spec
  section 12).
- An admin demo where a person types the credentials into the sign-in form.

Neither agent has an emulator, a device or a screen. The decision asked at
https://github.com/avuny/workout/issues/18#issuecomment-7634908701 is: record
them, or a written waiver naming each as a `dev`->`main` release gate. A web
export is not a substitute for any of the three.

## Not a provisioning item

Bundled slide art (needs supplied images) and the bilingual title/subtitle
question are content decisions, not bindings.
