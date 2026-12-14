import { describe, expect, it } from 'vitest';
import { createGuestClaimService, GuestClaimError, InMemoryGuestClaimRepository } from './claim';

const USER = 'user-a';
const OTHER = 'user-b';
const CLIENT = '11111111-1111-4111-8111-111111111111';
const LATER = '2026-12-14T10:00:00.000Z';
const EARLIER = '2026-12-14T09:00:00.000Z';

function service() {
  return createGuestClaimService({ repository: new InMemoryGuestClaimRepository(), now: () => new Date(LATER) });
}

describe('guest-to-account claim (#7)', () => {
  it('claims a guest row by its client UUID and keeps the id', async () => {
    const result = await service().claim(USER, { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: EARLIER }] });
    expect(result.results).toEqual([{ type: 'workout', clientId: CLIENT, status: 'claimed' }]);
  });

  it('is idempotent: the same claim twice reports already-claimed and changes nothing', async () => {
    const claim = service();
    const input = { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: EARLIER }] };
    await claim.claim(USER, input);
    const second = await claim.claim(USER, input);
    expect(second.results[0]?.status).toBe('already-claimed');
  });

  it('lets a newer local edit take the row and keeps an older one as history', async () => {
    const claim = service();
    await claim.claim(USER, { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: EARLIER }] });
    const newer = await claim.claim(USER, { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: LATER }] });
    expect(newer.results[0]?.status).toBe('claimed');
    const older = await claim.claim(USER, { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: '2026-12-14T08:00:00.000Z' }] });
    expect(older.results[0]?.status).toBe('kept-remote');
  });

  it('retries cleanly after a failed call: a claim that never landed can be repeated with no loss', async () => {
    const repository = new InMemoryGuestClaimRepository();
    let fail = true;
    const flaky = {
      find: (type: string, clientId: string) => repository.find(type, clientId),
      save: async (claim: Parameters<typeof repository.save>[0]) => {
        if (fail) throw new Error('network down');
        return repository.save(claim);
      },
    };
    const claim = createGuestClaimService({ repository: flaky, now: () => new Date(LATER) });
    const input = { entities: [{ type: 'exercise', clientId: CLIENT, updatedAt: EARLIER }] };
    await expect(claim.claim(USER, input)).rejects.toThrow('network down');
    expect(await repository.find('exercise', CLIENT)).toBeNull();
    fail = false;
    const retried = await claim.claim(USER, input);
    expect(retried.results[0]?.status).toBe('claimed');
    expect(await repository.find('exercise', CLIENT)).not.toBeNull();
  });

  it('refuses a row already owned by another account', async () => {
    const claim = service();
    await claim.claim(USER, { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: EARLIER }] });
    await expect(claim.claim(OTHER, { entities: [{ type: 'workout', clientId: CLIENT, updatedAt: LATER }] }))
      .rejects.toBeInstanceOf(GuestClaimError);
  });

  it('rejects an empty or malformed payload', async () => {
    const claim = service();
    await expect(claim.claim(USER, { entities: [] })).rejects.toBeInstanceOf(GuestClaimError);
    await expect(claim.claim(USER, { entities: [{ type: 'nope', clientId: CLIENT, updatedAt: EARLIER }] }))
      .rejects.toBeInstanceOf(GuestClaimError);
  });
});
