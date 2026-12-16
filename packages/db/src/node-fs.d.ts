/**
 * This package carries no @types/node (its runtime is the Worker-safe
 * Neon HTTP driver); the migration-parity test and the schema-layout test are
 * the only places that read the filesystem, so declare just that surface.
 */
declare module 'node:fs' {
  export function readFileSync(path: URL, encoding: 'utf8'): string;
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function readdirSync(path: string): string[];
  export function readdirSync(path: URL): string[];
  export function existsSync(path: string): boolean;
  export function existsSync(path: URL): boolean;
  export function statSync(path: string): { isDirectory(): boolean };
  export function statSync(path: URL): { isDirectory(): boolean };
}
