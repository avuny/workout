/**
 * Password and token hashing, shared by the mobile API's auth module and the
 * platform admin's own boundary. WebCrypto only: it runs unchanged in Workers
 * and in Node, and it keeps one implementation of the format below.
 *
 * Stored password format: `pbkdf2$<iterations>$<salt-b64>$<hash-b64>`.
 */

/**
 * Cloudflare Workers caps PBKDF2 at 100,000 iterations: deriveBits above
 * that throws NotSupportedError (live signup 500, 15 Dec 2026). OWASP
 * recommends 600,000 for PBKDF2-HMAC-SHA256, but that count cannot run on
 * the deployed platform at all, so we use the platform maximum. The
 * stored format carries the iteration count, so verification reads it
 * back per hash and the count can be raised (with rehash-on-login) if
 * the platform limit ever moves. Tradeoff recorded in
 * docs/modules/auth/spec.md (R2).
 */
export const WORKERS_PBKDF2_MAX_ITERATIONS = 100_000;
export const PBKDF2_ITERATIONS = WORKERS_PBKDF2_MAX_ITERATIONS;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, key, 256);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(new Uint8Array(bits))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iter, saltB64, hashB64] = stored.split('$');
  if (scheme !== 'pbkdf2' || !iter || !saltB64 || !hashB64) return false;
  const iterations = Number(iter);
  if (!Number.isInteger(iterations) || iterations <= 0) return false;
  try {
    const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
    return timingSafeEqualHex(toBase64(new Uint8Array(bits)), hashB64);
  } catch {
    // A hash stored above the platform iteration cap (e.g. created in
    // Node at 600,000) cannot be derived on Workers; refuse cleanly
    // instead of 500ing the sign-in path.
    return false;
  }
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * A well-formed hash of an unknown password. Comparing against it on a failed
 * lookup keeps the response time flat, so a missing account is not detectable
 * by timing.
 */
export const DUMMY_PASSWORD_HASH =
  `pbkdf2$${PBKDF2_ITERATIONS}$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=`;
