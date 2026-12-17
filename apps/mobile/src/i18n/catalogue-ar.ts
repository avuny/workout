import type { MessageEntry } from './catalogue';
import type { MessageKey } from './catalogue-en';

/**
 * Arabic catalogue (#131), partial on purpose.
 *
 * No Arabic copy is invented here: these are the Arabic strings that
 * already shipped (tab titles, loading, and the Profile sign-out and
 * linked-providers copy from the contracts locales), carried across
 * unchanged. Every other key falls back to English until Khaled or
 * a translator supplies it. A key here that is not in the English
 * catalogue is a compile error, because the record is keyed by
 * `MessageKey`.
 */
export const ar: Partial<Record<MessageKey, MessageEntry>> = {
  'common.loading': 'جارٍ التحميل…',
  'tabs.profile': 'الملف الشخصي',
  'tabs.history': 'السجل',
  'tabs.workout': 'التمرين',
  'tabs.exercises': 'التمارين',
  'tabs.measure': 'القياسات',
  'profile.title': 'الملف الشخصي',
  'profile.verifyEmail': 'تأكيد البريد الإلكتروني',
  'profile.hint': 'تسجيل الخروج يُبقي بياناتك المحلية على هذا الجهاز.',
  'profile.signOut': 'تسجيل الخروج',
  'profile.confirmTitle': 'تسجيل الخروج؟',
  'profile.confirmBody':
    'تسجيل الخروج يُنهي هذه الجلسة على هذا الجهاز. تبقى تدريباتك وقوالبك وتمارينك محفوظة على هذا الجهاز — سجّل الدخول مرة أخرى بنفس الحساب لرؤيتها مجددًا. لن يُحذف أي شيء.',
  'profile.confirmSavedAccount':
    'قد يبقى بريدك الإلكتروني أو اسم المستخدم ظاهرًا في شاشة تسجيل الدخول لتسجيل دخول أسرع؛ يمكنك إزالته من هناك.',
  'profile.confirmYes': 'تسجيل الخروج',
  'profile.confirmNo': 'البقاء مسجلًا',
  'profile.signingOut': 'جارٍ تسجيل الخروج…',
  'profile.signOutError': 'لم يكتمل تسجيل الخروج. ما زلت مسجلًا — حاول مرة أخرى.',
  'profile.providers.title': 'وسائل تسجيل الدخول',
  'profile.providers.passwordMethod': 'البريد الإلكتروني وكلمة المرور',
  'profile.providers.linkedAs': 'مرتبط باسم',
  'profile.providers.notLinked': 'غير مرتبط',
  'profile.providers.link': 'ربط',
  'profile.providers.unlink': 'إلغاء الربط',
  'profile.providers.unlinkConfirmTitle': 'إلغاء ربط هذا المزوّد؟',
  'profile.providers.unlinkConfirmBody':
    'لن تتمكن بعد ذلك من تسجيل الدخول عبر هذا المزوّد. سيبقى حسابك وبياناتك المحلية كما هي.',
  'profile.providers.unlinkConfirmYes': 'إلغاء الربط',
  'profile.providers.unlinkConfirmNo': 'الاحتفاظ بالربط',
  'profile.providers.unlinking': 'جارٍ إلغاء الربط…',
  'profile.providers.lastMethodHint': 'هذه آخر وسيلة تسجيل دخول متبقية لديك، لذا لا يمكن إلغاء ربطها.',
  'profile.providers.linkUnavailable':
    'تسجيل الدخول عبر المزوّدين غير متاح بعد، لذا لا يمكن بدء الربط من التطبيق اليوم.',
  'profile.providers.loading': 'جارٍ تحميل وسائل تسجيل الدخول…',
  'profile.providers.loadError': 'تعذّر تحميل وسائل تسجيل الدخول الخاصة بك.',
  'profile.providers.retry': 'إعادة المحاولة',
  'profile.providers.google': 'Google',
  'profile.providers.facebook': 'Facebook',
  'profile.providers.apple': 'Apple',
};
