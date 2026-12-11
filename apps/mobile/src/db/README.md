# Local DB
Source of truth. Drizzle + expo-sqlite; schema in `schema.ts`, versioned migrations in `migrations.ts` (append only), opened via `client.ts`. Synced tables carry client UUID `id`, `updated_at`, `deleted_at`. Token secrets live in secure storage, never SQLite.
