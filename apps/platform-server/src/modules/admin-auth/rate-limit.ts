/**
 * Admin sign-in rate limiting (Slice 2, #10).
 *
 * Keyed by the calling client, not by the account: an identifier-keyed lockout
 * would let anyone who knows an admin's email lock that admin out by spraying
 * wrong passwords. Rotating the email therefore gains an attacker nothing,
 * because the counter never looked at the email in the first place.
 *
 * What it does not cover, stated rather than implied: counts live in the
 * isolate's memory, so a multi-isolate deploy enforces the limit per isolate and
 * an attacker spreading attempts across isolates gets more tries than the
 * configured maximum. Production needs the counts in a shared store (KV or a
 * Durable Object); the interface below is what that implementation replaces,
 * and nothing else changes.
 */
export interface AdminSignInRateLimiter {
  /** True when this client has used up its failures inside the window. */
  isLimited(clientKey: string, now: Date): boolean;
  recordFailure(clientKey: string, now: Date): void;
  recordSuccess(clientKey: string): void;
  /** Seconds until the client may try again, for the Retry-After header. */
  retryAfterSeconds(clientKey: string, now: Date): number;
}

export class InMemoryAdminSignInRateLimiter implements AdminSignInRateLimiter {
  private readonly failures = new Map<string, number[]>();

  constructor(
    private readonly maxFailures = 10,
    private readonly windowMs = 15 * 60 * 1000,
    private readonly maxClients = 10_000,
  ) {}

  private prune(now: Date): void {
    for (const [key, stamps] of this.failures) {
      const recent = stamps.filter((stamp) => now.getTime() - stamp < this.windowMs);
      if (recent.length === 0) this.failures.delete(key);
      else this.failures.set(key, recent);
    }
    // Bounded memory under a flood of distinct clients: drop the oldest keys.
    while (this.failures.size > this.maxClients) {
      const oldest = this.failures.keys().next().value;
      if (oldest === undefined) break;
      this.failures.delete(oldest);
    }
  }

  private recent(clientKey: string, now: Date): number[] {
    this.prune(now);
    return this.failures.get(clientKey) ?? [];
  }

  isLimited(clientKey: string, now: Date): boolean {
    return this.recent(clientKey, now).length >= this.maxFailures;
  }

  retryAfterSeconds(clientKey: string, now: Date): number {
    const stamps = this.recent(clientKey, now);
    const oldest = stamps[0];
    if (oldest === undefined) return 0;
    return Math.max(1, Math.ceil((oldest + this.windowMs - now.getTime()) / 1000));
  }

  recordFailure(clientKey: string, now: Date): void {
    const stamps = this.recent(clientKey, now);
    stamps.push(now.getTime());
    this.failures.set(clientKey, stamps);
    this.prune(now);
  }

  recordSuccess(clientKey: string): void {
    this.failures.delete(clientKey);
  }
}

/**
 * The calling client, as far as the edge tells us. `cf-connecting-ip` is set by
 * Cloudflare and cannot be spoofed by the caller there; `x-forwarded-for` is the
 * fallback for a proxy in front of the worker.
 */
export function clientKeyOf(headers: Headers): string | null {
  const direct = headers.get('cf-connecting-ip');
  if (direct) return direct.trim();
  const forwarded = headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  return first ? first : null;
}
