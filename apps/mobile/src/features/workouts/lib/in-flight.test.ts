import { describe, expect, it } from 'vitest';
import { createSingleFlight } from './in-flight';

describe('createSingleFlight', () => {
  it('drops a second call while the first is in flight', async () => {
    const singleFlight = createSingleFlight();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const first = singleFlight(async () => {
      calls += 1;
      await gate;
      return 'first';
    });
    await expect(
      singleFlight(async () => {
        calls += 1;
        return 'second';
      }),
    ).resolves.toBeUndefined();
    release();
    await expect(first).resolves.toBe('first');
    expect(calls).toBe(1);
  });

  it('runs again after the first call settles, including on rejection', async () => {
    const singleFlight = createSingleFlight();
    await expect(
      singleFlight(async () => {
        throw new Error('save failed');
      }),
    ).rejects.toThrow('save failed');
    await expect(singleFlight(async () => 'retry')).resolves.toBe('retry');
  });
});
