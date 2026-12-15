import { neon } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';

/**
 * Neon HTTP driver: the only Postgres transport that fits Cloudflare
 * Workers without sockets. Each query is one HTTPS request to Neon, so
 * there is no connection pool to manage per isolate and no
 * `nodejs_compat` flag is needed. Interactive transactions are not
 * available over HTTP; code that needs atomicity must use a single
 * statement (compare-and-set UPDATE ... RETURNING) or `db.batch([...])`,
 * which Neon runs as one transaction. The auth repository is written
 * that way (see apps/server drizzle-repository).
 *
 * Use Neon's pooled connection string at runtime; use the direct
 * (unpooled) string for migrations (docs/deploy.md).
 */
export type Db = NeonHttpDatabase;

export function createDb(databaseUrl: string): Db {
  return drizzle(neon(databaseUrl));
}

export { sql } from 'drizzle-orm';
