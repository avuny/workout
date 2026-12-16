import { describe, expect, it } from 'vitest';

import { isOnboardingDue, markOnboardingSeen, resetOnboarding, type OnboardingStore } from './onboarding-flag';

/**
 * F2 on issue 109: onboarding is shown once, the flag persists, and it can be reset.
 *
 * The "relaunch" here is a fresh store object reading the same backing map, which
 * is what a cold start does with SecureStore or localStorage: the value lives
 * outside the process, so a new instance sees it. That is the honest limit of a
 * unit test - it proves the rule and the persistence contract, not the native
 * keystore. The device-level proof would be a reinstall-and-relaunch capture,
 * which the harness cannot take.
 */
function memoryStore(backing: Map<string, string>): OnboardingStore {
  return {
    get: async () => backing.get('onboarding.completedAt') ?? null,
    set: async (value) => { backing.set('onboarding.completedAt', value); },
    clear: async () => { backing.delete('onboarding.completedAt'); },
  };
}

describe('onboarding shown once (F2)', () => {
  it('is due on a fresh install', async () => {
    const backing = new Map<string, string>();
    expect(await isOnboardingDue(memoryStore(backing))).toBe(true);
  });

  it('is not due after completion, and stays that way across a relaunch', async () => {
    const backing = new Map<string, string>();
    await markOnboardingSeen(memoryStore(backing), new Date('2026-12-16T12:00:00Z'));
    expect(await isOnboardingDue(memoryStore(backing))).toBe(false);
    expect(backing.get('onboarding.completedAt')).toBe('2026-12-16T12:00:00.000Z');
  });

  it('is due again after a reset, which is what makes it reachable', async () => {
    const backing = new Map<string, string>();
    await markOnboardingSeen(memoryStore(backing));
    await resetOnboarding(memoryStore(backing));
    expect(await isOnboardingDue(memoryStore(backing))).toBe(true);
  });
});
