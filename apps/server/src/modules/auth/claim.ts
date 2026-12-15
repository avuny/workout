import {
  guestClaimRequestSchema,
  type GuestClaimResponse,
  type GuestClaimStatus,
} from '@avuny/workout-contracts';

/**
 * Guest-to-account claim (#7). The server records ownership of the guest's
 * client UUIDs and the local write time that won; it stores no payload, so the
 * mobile cache keeps its ids and a repeated claim is safe.
 */
export type StoredClaim = {
  userId: string;
  type: string;
  clientId: string;
  clientUpdatedAt: Date;
  claimedAt: Date;
};

export interface GuestClaimRepository {
  find(type: string, clientId: string): Promise<StoredClaim | null>;
  /**
   * Monotonic compare-and-set save: applies only if no row exists, or the
   * existing row belongs to the same user and this claim's
   * clientUpdatedAt is strictly newer. Returns the applied claim, or
   * null when nothing moved (a concurrent claim won, or another account
   * owns the row). Postgres impl must enforce this in the upsert itself
   * (conditional ON CONFLICT ... WHERE ... RETURNING), not by reading
   * first — agent-011 review of #49, F2.
   */
  save(claim: StoredClaim): Promise<StoredClaim | null>;
}

export class InMemoryGuestClaimRepository implements GuestClaimRepository {
  private readonly byClient = new Map<string, StoredClaim>();
  private static key(type: string, clientId: string) {
    return `${type}:${clientId}`;
  }
  async find(type: string, clientId: string) {
    return this.byClient.get(InMemoryGuestClaimRepository.key(type, clientId)) ?? null;
  }
  async save(claim: StoredClaim) {
    const key = InMemoryGuestClaimRepository.key(claim.type, claim.clientId);
    const current = this.byClient.get(key);
    if (
      current &&
      (current.userId !== claim.userId ||
        claim.clientUpdatedAt.getTime() <= current.clientUpdatedAt.getTime())
    ) {
      return null;
    }
    this.byClient.set(key, claim);
    return claim;
  }
}

export class GuestClaimError extends Error {
  constructor(readonly code: 'VALIDATION', readonly status: 400) {
    super(code);
  }
}

export interface GuestClaimService {
  claim(userId: string, input: unknown): Promise<GuestClaimResponse>;
}

export function createGuestClaimService(deps: {
  repository: GuestClaimRepository;
  now?: () => Date;
}): GuestClaimService {
  const now = deps.now ?? (() => new Date());
  return {
    async claim(userId, input) {
      const parsed = guestClaimRequestSchema.safeParse(input);
      if (!parsed.success) throw new GuestClaimError('VALIDATION', 400);

      // Read the whole batch before writing anything, so a rejected entry can
      // never leave half the batch saved.
      const existing = await Promise.all(
        parsed.data.entities.map((entry) => deps.repository.find(entry.type, entry.clientId)),
      );

      const results: GuestClaimResponse['results'] = [];
      const toSave: Array<{ index: number; base: { type: GuestClaimResponse['results'][number]['type']; clientId: string }; claim: StoredClaim }> = [];
      parsed.data.entities.forEach((entry, index) => {
        const current = existing[index] ?? null;
        const base = { type: entry.type, clientId: entry.clientId };
        if (current && current.userId !== userId) {
          // Another account owns this row: report it per entry and claim the
          // rest of the batch, so one cross-account row cannot starve it.
          results.push({ ...base, status: 'conflict' satisfies GuestClaimStatus });
          return;
        }
        const incoming = new Date(entry.updatedAt);
        if (!current || incoming.getTime() > current.clientUpdatedAt.getTime()) {
          toSave.push({
            index,
            base,
            claim: { userId, ...base, clientUpdatedAt: incoming, claimedAt: now() },
          });
          results.push({ ...base, status: 'claimed' satisfies GuestClaimStatus });
        } else if (incoming.getTime() === current.clientUpdatedAt.getTime()) {
          results.push({ ...base, status: 'already-claimed' satisfies GuestClaimStatus });
        } else {
          results.push({ ...base, status: 'kept-remote' satisfies GuestClaimStatus });
        }
      });

      for (const { index, base, claim } of toSave) {
        const applied = await deps.repository.save(claim);
        if (applied) continue;
        // A concurrent claim landed between our read and save and the
        // monotonic save refused to move the row backwards. Report what
        // actually holds now instead of the stale read.
        const current = await deps.repository.find(claim.type, claim.clientId);
        const status: GuestClaimStatus =
          !current || current.userId !== userId
            ? 'conflict'
            : claim.clientUpdatedAt.getTime() === current.clientUpdatedAt.getTime()
              ? 'already-claimed'
              : 'kept-remote';
        results[index] = { ...base, status };
      }
      return { results };
    },
  };
}
