import { describe, expect, it } from 'vitest';
import { DUMMY_PASSWORD_HASH, hashPassword, sha256Hex, verifyPassword } from './password';

describe('password hashing', () => {
  it('round-trips a password and rejects a different one', async () => {
    const stored = await hashPassword('correct horse battery staple');
    expect(stored.startsWith('pbkdf2$600000$')).toBe(true);
    expect(await verifyPassword('correct horse battery staple', stored)).toBe(true);
    expect(await verifyPassword('correct horse battery stapl', stored)).toBe(false);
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
