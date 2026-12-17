/**
 * A local id, without assuming the platform has one (issue 165).
 *
 * `crypto.randomUUID` is not in Hermes on every build, and a release APK is
 * where that shows: the guest action called it bare, the handler threw before
 * it could navigate, and "Continue Without an Account" did nothing at all on a
 * device while every test passed. Every other call site in the app already
 * guarded it; this is that guard in one place so the next caller does not have
 * to remember it.
 */
export function newLocalId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
