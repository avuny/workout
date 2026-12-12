# slides (admin API)

The admin slide API for the platform server (Slice 2, #10). Every route declares
`slides:write` from the shared permission catalog, so `registerRoutes` refuses to
serve them without an authenticate hook and rejects a principal that lacks it:

- `GET /admin/slides` - every slide, active or not, in position order.
- `POST /admin/slides` - create; the slide lands active at the end.
- `PATCH /admin/slides/:id` - title/subtitle edits.
- `PATCH /admin/slides/:id/active` - activate or deactivate; never a delete.
- `POST /admin/slides/reorder` - a full permutation in one call.
- `POST /admin/slides/image` - multipart upload; type, size and file signature are
  checked before storage, and an oversized body is refused before it is read.

The rules themselves live in `packages/slides` (`@avuny/workout-slides`), shared with
the public API in `apps/server`; this module is HTTP only. The image storage provider
is an owner decision, so uploads currently go to a local in-memory adapter and return
`memory://` URLs that the app cannot fetch.
