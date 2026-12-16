import type { Limit } from '@avuny/workout-contracts';

/** English upgrade-prompt copy; `ar.ts` carries identical keys. */
export interface UpgradePromptCopy {
  title: string;
  body: (cap: number) => string;
}

export const upgradePromptEn: Record<Limit, UpgradePromptCopy> = {
  'max-templates': {
    title: 'Template limit reached',
    body: (cap) =>
      `Your plan allows ${cap} templates. Upgrade to create more. Your existing templates stay available.`,
  },
  'max-exercises-per-workout': {
    title: 'Exercise limit reached',
    body: (cap) =>
      `Your plan allows ${cap} exercises per workout. Upgrade to add more. This workout stays as it is.`,
  },
  'max-custom-exercises': {
    title: 'Custom exercise limit reached',
    body: (cap) =>
      `Your plan allows ${cap} custom exercises. Upgrade to create more. Your existing custom exercises stay available.`,
  },
};
