// A local that happens to be called `crypto` is not the global. The check must
// not fire on it, or it will be turned off the first time someone names a
// variable badly.
interface Wallet {
  randomUUID: () => string;
}

export function idFrom(wallet: Wallet): string {
  return wallet.randomUUID();
}

export function localCrypto(): string {
  const crypto = { randomUUID: () => 'fixed' };
  return crypto.randomUUID();
}
