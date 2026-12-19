// The shape #165 and #225 shipped: a direct call on the global. Hermes has no
// crypto, so this throws on a release Android build and passes on Node.
export function newId(): string {
  return crypto.randomUUID();
}
