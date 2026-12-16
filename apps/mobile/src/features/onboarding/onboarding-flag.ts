/**
 * The shown-once half of U6's F2 (issue 109): onboarding is shown once, the flag is
 * persisted, and completing or skipping records it.
 *
 * The storage is an interface with an Expo binding, the same shape as the guest
 * store in `features/auth/lib/guest.ts`: web keeps it in localStorage, native in
 * SecureStore. That keeps the rule testable - a fake store is the whole test
 * surface - and it survives a cold start because the value lives outside the
 * process.
 */
export interface OnboardingStore {
  get(): Promise<string | null>;
  set(value: string): Promise<void>;
  clear(): Promise<void>;
}

export const ONBOARDING_KEY = 'onboarding.completedAt';

export async function expoOnboardingStore(): Promise<OnboardingStore> {
  if (typeof window !== 'undefined' && window.localStorage) {
    return {
      get: async () => window.localStorage.getItem(ONBOARDING_KEY),
      set: async (value) => { window.localStorage.setItem(ONBOARDING_KEY, value); },
      clear: async () => { window.localStorage.removeItem(ONBOARDING_KEY); },
    };
  }
  const SecureStore = await import('expo-secure-store');
  return {
    get: () => SecureStore.getItemAsync(ONBOARDING_KEY),
    set: (value) => SecureStore.setItemAsync(ONBOARDING_KEY, value),
    clear: () => SecureStore.deleteItemAsync(ONBOARDING_KEY),
  };
}

/** Onboarding is due when nothing has recorded a completion. */
export async function isOnboardingDue(store: OnboardingStore): Promise<boolean> {
  return (await store.get()) === null;
}

/** Records completion (Get Started) or a deliberate skip; both mean "seen". */
export async function markOnboardingSeen(
  store: OnboardingStore,
  now: Date = new Date(),
): Promise<void> {
  await store.set(now.toISOString());
}

/** Makes it reachable again, which is the other half of F2. */
export async function resetOnboarding(store: OnboardingStore): Promise<void> {
  await store.clear();
}
