import type { LinkedProvidersCopy } from './en';

/** Arabic copy for the Profile linked-providers section; identical keys to `en.ts`. */
export const linkedProvidersAr: LinkedProvidersCopy = {
  title: 'وسائل تسجيل الدخول',
  passwordMethod: 'البريد الإلكتروني وكلمة المرور',
  linkedAs: 'مرتبط باسم',
  notLinked: 'غير مرتبط',
  link: 'ربط',
  unlink: 'إلغاء الربط',
  unlinkConfirmTitle: 'إلغاء ربط هذا المزوّد؟',
  unlinkConfirmBody:
    'لن تتمكن بعد ذلك من تسجيل الدخول عبر هذا المزوّد. سيبقى حسابك وبياناتك المحلية كما هي.',
  unlinkConfirmYes: 'إلغاء الربط',
  unlinkConfirmNo: 'الاحتفاظ بالربط',
  unlinking: 'جارٍ إلغاء الربط…',
  lastMethodHint: 'هذه آخر وسيلة تسجيل دخول متبقية لديك، لذا لا يمكن إلغاء ربطها.',
  linkUnavailable: 'تسجيل الدخول عبر المزوّدين غير متاح بعد، لذا لا يمكن بدء الربط من التطبيق اليوم.',
  loading: 'جارٍ تحميل وسائل تسجيل الدخول…',
  loadError: 'تعذّر تحميل وسائل تسجيل الدخول الخاصة بك.',
  retry: 'إعادة المحاولة',
  providers: { google: 'Google', facebook: 'Facebook', apple: 'Apple' },
};
