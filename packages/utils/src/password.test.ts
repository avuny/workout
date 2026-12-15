import { describe, expect, it } from 'vitest';
import {
  DUMMY_PASSWORD_HASH,
  PBKDF2_ITERATIONS,
  WORKERS_PBKDF2_MAX_ITERATIONS,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from './password';

describe('password hashing', () => {
  it('stays within the Cloudflare Workers PBKDF2 iteration limit', async () => {
    expect(PBKDF2_ITERATIONS).toBeGreaterThan(0);
    expect(PBKDF2_ITERATIONS).toBeLessThanOrEqual(WORKERS_PBKDF2_MAX_ITERATIONS);

    const stored = await hashPassword('worker-safe-password');
    const [, iter] = stored.split('$');
    expect(Number(iter)).toBeLessThanOrEqual(WORKERS_PBKDF2_MAX_ITERATIONS);

    const [, dummyIter] = DUMMY_PASSWORD_HASH.split('$');
    expect(Number(dummyIter)).toBeLessThanOrEqual(WORKERS_PBKDF2_MAX_ITERATIONS);
  });

  it('round-trips a password and rejects a different one', async () => {
    const stored = await hashPassword('correct horse battery staple');
    expect(stored.startsWith('pbkdf2$100000$')).toBe(true);
    expect(await verifyPassword('correct horse battery staple', stored)).toBe(true);
    expect(await verifyPassword('correct horse battery stapl', stored)).toBe(false);
  });

  it('verifies a self-describing hash with a different iteration count', async () => {
    const salt = new Uint8Array(16).fill(1);
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('legacy-pw'), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 10_000 }, key, 256);
    const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
    const legacy = `pbkdf2$10000$${b64(salt)}$${b64(new Uint8Array(bits))}`;
    expect(await verifyPassword('legacy-pw', legacy)).toBe(true);
    expect(await verifyPassword('wrong-pw', legacy)).toBe(false);
  });

  it('never verifies against the dummy hash', async () => {
    expect(await verifyPassword('anything', DUMMY_PASSWORD_HASH)).toBe(false);
  });

  it('rejects a malformed stored value instead of throwing', async () => {
    expect(await verifyPassword('x', 'not-a-hash')).toBe(false);
  });

  it('hashes tokens deterministically', async () => {
    expect(await sha256Hex('token')).toBe(
      '3c469e9d6c5875d37a43f353d4f88e61fcf812c66eee3457465a40b0da4153e0',
    );
  });
});
