// The escape hatch, and the reason the check is not a ban: feature-test the
// global on a local first, the way newLocalId does in
// apps/mobile/src/features/exercises/lib/custom-exercise.ts. This must pass.
export function newLocalId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function formatCount(locale: string, n: number): string {
  return new Intl.NumberFormat(locale).format(n);
}
