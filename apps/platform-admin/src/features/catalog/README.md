# catalog
Exercise catalog admin (Slice 3, #11): list/create/edit/delete catalog rows
against `apps/platform-server` `/admin/catalog/exercises` (`catalog:write`).
`api.ts` is the port, `use-catalog.ts` the controller (mutations re-read the
list + catalog version), `catalog-screen.tsx` the screen. Saves bump the
catalog version and reach phones as deltas; custom exercises are never
touched. Image is an `assetUrl` field only until the image provider is chosen.
