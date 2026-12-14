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
  save(claim: StoredClaim): Promise<void>;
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
    this.byClient.set(InMemoryGuestClaimRepository.key(claim.type, claim.clientId), claim);
  }
}

export class GuestClaimError extends Error {
  constructor(
    readonly code: 'VALIDATION' | 'CONFLICT',
    readonly status: 400 | 409,
  ) {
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
      const results: GuestClaimResponse['results'] = [];
      for (const entry of parsed.data.entities) {
        const existing = await deps.repository.find(entry.type, entry.clientId);
        if (existing && existing.userId !== userId) throw new GuestClaimError('CONFLICT', 409);
        const incoming = new Date(entry.updatedAt);
        const base = { type: entry.type, clientId: entry.clientId };
        if (!existing || incoming.getTime() > existing.clientUpdatedAt.getTime()) {
          await deps.repository.save({
            userId,
            ...base,
            clientUpdatedAt: incoming,
            claimedAt: now(),
          });
          results.push({ ...base, status: 'claimed' satisfies GuestClaimStatus });
        } else if (incoming.getTime() === existing.clientUpdatedAt.getTime()) {
          results.push({ ...base, status: 'already-claimed' satisfies GuestClaimStatus });
        } else {
          results.push({ ...base, status: 'kept-remote' satisfies GuestClaimStatus });
        }
      }
      return { results };
    },
  };
}
