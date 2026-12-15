/**
 * This package carries no @types/node (its runtime is the Worker-safe
 * Neon HTTP driver); the migration-parity test is the one place that
 * reads a file, so declare just that surface.
 */
declare module 'node:fs' {
  export function readFileSync(path: URL, encoding: 'utf8'): string;
}
