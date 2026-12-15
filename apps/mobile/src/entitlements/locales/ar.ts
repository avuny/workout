import type { Limit } from '@avuny/workout-contracts';
import type { UpgradePromptCopy } from './en';

/** Arabic upgrade-prompt copy; identical keys to `en.ts`. */
export const upgradePromptAr: Record<Limit, UpgradePromptCopy> = {
  'max-templates': {
    title: 'تم بلوغ حد القوالب',
    body: (cap) =>
      `تسمح خطتك بـ ${cap} قوالب. قم بالترقية لإنشاء المزيد. قوالبك الحالية تبقى متاحة.`,
  },
  'max-exercises-per-workout': {
    title: 'تم بلوغ حد التمارين',
    body: (cap) =>
      `تسمح خطتك بـ ${cap} تمارين في التمرين الواحد. قم بالترقية لإضافة المزيد. هذا التمرين يبقى كما هو.`,
  },
  'max-custom-exercises': {
    title: 'تم بلوغ حد التمارين المخصصة',
    body: (cap) =>
      `تسمح خطتك بـ ${cap} تمارين مخصصة. قم بالترقية لإنشاء المزيد. تمارينك المخصصة الحالية تبقى متاحة.`,
  },
};
