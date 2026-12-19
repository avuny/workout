import type { MessageEntry } from './catalogue';
import type { MessageKey } from './catalogue-en';

/**
 * Arabic catalogue (#131), partial on purpose.
 *
 * No Arabic copy is invented here: these are the Arabic strings that
 * already shipped (tab titles, loading, the Profile sign-out and
 * linked-providers copy, and the workout, history, template and
 * upgrade-prompt copy from the contracts locales), carried across
 * unchanged, as are the auth error entries from the contracts
 * `authErrorMessages`. The few exercises entries are the shipped Arabic for
 * the identical English string elsewhere (tab title, picker). Every other key falls back to English until Khaled or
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
  'auth.errors.validation':
    'تحقق من البريد الإلكتروني واسم المستخدم وكلمة المرور وحاول مرة أخرى.',
  'auth.errors.emailAlreadyRegistered':
    'يوجد حساب بهذا البريد الإلكتروني بالفعل. جرّب تسجيل الدخول بدلاً من ذلك.',
  'auth.errors.usernameAlreadyTaken':
    'اسم المستخدم هذا مستخدم بالفعل. اختر اسمًا آخر.',
  'auth.errors.invalidCredentials':
    'البريد الإلكتروني أو اسم المستخدم أو كلمة المرور غير صحيحة.',
  'auth.errors.rateLimited': 'محاولات كثيرة جداً. حاول مرة أخرى لاحقاً.',
  'auth.errors.unauthorized': 'سجّل الدخول للمتابعة.',
  'auth.errors.forbidden': 'ليس لديك إذن للقيام بذلك.',
  'auth.errors.otpInvalid': 'الرمز غير صحيح. يرجى المحاولة مرة أخرى.',
  'auth.errors.otpExpired': 'انتهت صلاحية هذا الرمز. يرجى طلب رمز جديد.',
  'auth.errors.otpAttemptsExceeded':
    'عدد المحاولات الخاطئة كثيرة جدًا. لم يعد هذا الرمز صالحًا.',
  'auth.errors.otpResendTooSoon': 'يرجى الانتظار قبل طلب رمز جديد.',
  'auth.errors.otpRateLimited': 'طلبات كثيرة جدًا. يرجى المحاولة لاحقًا.',
  'auth.errors.identityAlreadyLinked':
    'حساب المزوّد هذا مرتبط بالفعل بحساب آخر.',
  'auth.errors.identityNotLinked': 'هذا المزوّد غير مرتبط بحسابك.',
  'auth.errors.unlinkLastMethod':
    'لا يمكنك إلغاء ربط آخر وسيلة تسجيل دخول متبقية لديك. أضف وسيلة أخرى لتسجيل الدخول أولًا.',
  'auth.errors.providerNotConfigured': 'هذا المزوّد غير متاح بعد.',
  'auth.errors.providerTokenInvalid':
    'تعذّر التحقق من تسجيل الدخول عبر هذا المزوّد. يرجى المحاولة مرة أخرى.',
  'auth.errors.providerEmailUnverified':
    'حساب المزوّد هذا ليس لديه بريد إلكتروني مؤكد، لذا لا يمكن ربطه.',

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
  'profile.signOutError':
    'لم يكتمل تسجيل الخروج. ما زلت مسجلًا — حاول مرة أخرى.',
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
  'profile.providers.lastMethodHint':
    'هذه آخر وسيلة تسجيل دخول متبقية لديك، لذا لا يمكن إلغاء ربطها.',
  'profile.providers.linkUnavailable':
    'تسجيل الدخول عبر المزوّدين غير متاح بعد، لذا لا يمكن بدء الربط من التطبيق اليوم.',
  'profile.providers.loading': 'جارٍ تحميل وسائل تسجيل الدخول…',
  'profile.providers.loadError': 'تعذّر تحميل وسائل تسجيل الدخول الخاصة بك.',
  'profile.providers.retry': 'إعادة المحاولة',
  'profile.providers.google': 'Google',
  'profile.providers.facebook': 'Facebook',
  'profile.providers.apple': 'Apple',

  'workout.title': 'التمرين',
  'workout.loading': 'جارٍ تحميل التمرين…',
  'workout.empty': 'لا يوجد تمرين قيد التنفيذ.',
  'workout.start': 'ابدأ التمرين',
  'workout.addExercise': 'أضف تمرينًا',
  'workout.addSet': 'أضف مجموعة',
  'workout.remove': 'إزالة',
  'workout.moveUp': 'أعلى',
  'workout.moveDown': 'أسفل',
  'workout.complete': 'إكمال',
  'workout.completed': 'تم',
  'workout.finish': 'إنهاء التمرين',
  'workout.discard': 'تجاهل التمرين',
  'workout.discardConfirm': 'تجاهل هذا التمرين؟ لا يمكن التراجع عن هذا.',
  'workout.discardYes': 'تجاهل',
  'workout.discardNo': 'الاحتفاظ بالتمرين',
  'workout.rest': 'راحة',
  'workout.skipRest': 'تخطي الراحة',
  'workout.previous': 'السابق',
  'workout.weightKg': 'كغ',
  'workout.weightLb': 'رطل',
  'workout.reps': 'التكرارات',
  'workout.durationSeconds': 'الثواني',
  'workout.distanceMeters': 'الأمتار',
  'workout.picker.title': 'أضف تمرينًا',
  'workout.picker.searchPlaceholder': 'ابحث عن التمارين',
  'workout.picker.loading': 'جارٍ تحميل التمارين…',
  'workout.picker.empty': 'لا توجد تمارين مطابقة. جرّب بحثًا مختلفًا.',
  'workout.picker.custom': 'مخصص',
  'workout.picker.close': 'إغلاق',
  'workout.bar.inProgress': 'تمرين قيد التنفيذ',
  'workout.bar.rest': 'راحة',
  'workout.errors.active-workout-exists': 'يوجد تمرين قيد التنفيذ بالفعل.',
  'workout.errors.workout-not-found':
    'تعذّر العثور على هذا التمرين على هذا الجهاز.',
  'workout.errors.exercise-not-found':
    'تعذّر العثور على هذا التمرين على هذا الجهاز.',
  'workout.errors.set-not-found':
    'تعذّر العثور على هذه المجموعة على هذا الجهاز.',
  'workout.errors.set-incomplete': 'أكمل قياسات المجموعة أولًا.',
  'workout.errors.set-invalid': 'قيم هذه المجموعة غير صالحة لهذا التمرين.',
  'workout.errors.rest-invalid':
    'يجب أن تكون الراحة عددًا صحيحًا موجبًا من الثواني.',
  'workout.errors.position-invalid': 'هذا الموضع غير صالح.',
  'workout.errors.workout-not-active': 'لم يعد هذا التمرين قيد التنفيذ.',
  'workout.errors.workout-not-finished': 'لم يتم إنهاء هذا التمرين.',
  'workout.errors.saveError': 'تعذّر حفظ هذا التغيير على هذا الجهاز.',
  'workout.errors.loadError': 'تعذّر تحميل تمرينك من هذا الجهاز.',
  'workout.errors.pickerLoadError': 'تعذّر تحميل التمارين من هذا الجهاز.',
  'workout.errors.invalidWeight': 'أدخل وزنًا صالحًا.',
  'workout.errors.invalidValue': 'أدخل قيمة صالحة.',
  'workout.errors.settingSaveError': 'تعذّر حفظ هذا الإعداد على هذا الجهاز.',
  'workout.errors.exerciseLimit':
    'تسمح خطتك بـ {limit} تمارين في التمرين الواحد. قم بالترقية لإضافة المزيد.',

  'history.list.title': 'السجل',
  'history.list.loading': 'جارٍ تحميل السجل…',
  'history.list.empty': 'لا توجد تمارين منتهية بعد. أنهِ تمرينًا وسيظهر هنا.',
  'history.list.exercises': 'تمارين',
  'history.list.sets': 'مجموعات',
  'history.list.volume': 'الحجم',
  'history.detail.back': 'عودة إلى السجل',
  'history.detail.titleLabel': 'العنوان',
  'history.detail.saveTitle': 'حفظ العنوان',
  'history.detail.delete': 'حذف التمرين',
  'history.detail.deleteConfirm': 'حذف هذا التمرين من السجل؟',
  'history.detail.deleteYes': 'حذف',
  'history.detail.deleteNo': 'الاحتفاظ بالتمرين',
  'history.detail.completed': 'تم',
  'history.detail.weightKg': 'كغ',
  'history.detail.weightLb': 'رطل',
  'history.detail.reps': 'التكرارات',
  'history.detail.durationSeconds': 'الثواني',
  'history.detail.distanceMeters': 'الأمتار',
  'history.errors.loadError': 'تعذّر تحميل السجل من هذا الجهاز.',

  'templates.list.quickStart': 'بدء سريع',
  'templates.list.myTemplates': 'قوالبي',
  'templates.list.exampleTemplates': 'قوالب أمثلة',
  'templates.list.loading': 'جارٍ تحميل القوالب…',
  'templates.list.emptyTitle': 'لا توجد قوالب بعد',
  'templates.list.emptyBody': 'أنشئ قالبًا مرة واحدة، ثم ابدأ التمارين منه.',
  'templates.list.examplesEmpty': 'لا توجد قوالب أمثلة بعد.',
  'templates.list.create': 'إنشاء قالب',
  'templates.list.start': 'بدء التمرين',
  'templates.list.edit': 'تعديل',
  'templates.list.limitReached':
    'تم الوصول إلى حد القوالب. قم بالترقية لإنشاء المزيد.',
  'templates.list.loadError': 'تعذّر تحميل القوالب من هذا الجهاز.',
  'templates.list.startError':
    'تعذّر بدء هذا التمرين. أنهِ التمرين الجاري أو تجاهله أولًا.',
  'templates.editor.newTitle': 'قالب جديد',
  'templates.editor.editTitle': 'تعديل القالب',
  'templates.editor.titleLabel': 'عنوان القالب',
  'templates.editor.notesLabel': 'ملاحظات',
  'templates.editor.save': 'حفظ القالب',
  'templates.editor.addExercise': 'إضافة تمرين',
  'templates.editor.addSet': 'إضافة مجموعة',
  'templates.editor.removeSet': 'إزالة المجموعة',
  'templates.editor.cancel': 'إلغاء',
  'templates.editor.removeExercise': 'إزالة',
  'templates.editor.moveUp': 'تحريك لأعلى',
  'templates.editor.moveDown': 'تحريك لأسفل',
  'templates.editor.targetField.weightKg': 'الوزن (كجم)',
  'templates.editor.targetField.reps': 'التكرارات',
  'templates.editor.targetField.durationSeconds': 'المدة (ثوانٍ)',
  'templates.editor.targetField.distanceMeters': 'المسافة (متر)',
  'templates.editor.emptyExercises': 'أضف تمرينًا إلى هذا القالب.',
  'templates.editor.discardTitle': 'تجاهل التغييرات؟',
  'templates.editor.discardBody': 'يحتوي هذا القالب على تغييرات غير محفوظة.',
  'templates.editor.keepEditing': 'متابعة التعديل',
  'templates.editor.discard': 'تجاهل',
  'templates.editor.saveError': 'تعذّر حفظ القالب على هذا الجهاز.',
  'templates.editor.errors.title-required': 'العنوان مطلوب.',
  'templates.editor.errors.exercises-required': 'أضف تمرينًا واحدًا على الأقل.',
  'templates.editor.errors.rest-invalid':
    'يجب أن تكون الراحة عددًا صحيحًا موجبًا من الثواني.',
  'templates.editor.errors.unknown-exercise': 'تمرين غير معروف.',
  'templates.editor.errors.weight-invalid': 'يجب أن يكون الوزن صفرًا أو أكثر.',
  'templates.editor.errors.reps-invalid':
    'يجب أن تكون التكرارات عددًا صحيحًا موجبًا.',
  'templates.editor.errors.duration-invalid':
    'يجب أن تكون المدة صفرًا أو أكثر من الثواني الصحيحة.',
  'templates.editor.errors.distance-invalid':
    'يجب أن تكون المسافة صفرًا أو أكثر.',
  'templates.editor.errors.target-field-not-used':
    'أحد الأهداف لا ينطبق على نوع هذا التمرين.',
  'templates.editor.errors.example-read-only': 'قوالب الأمثلة للقراءة فقط.',
  'templates.editor.errors.template-limit':
    'تم الوصول إلى حد القوالب. قم بالترقية لإنشاء المزيد.',
  'templates.editor.errors.owner-mismatch': 'ينتمي هذا القالب إلى حساب آخر.',
  'templates.editor.errors.template-deleted': 'حُذف هذا القالب ولا يمكن تعديله.',
  'templates.editor.restSeconds': 'راحة {seconds} ث',
  'templates.updatePrompt.title': 'تحديث "{title}"؟',
  'templates.updatePrompt.body':
    'اختلف هذا التمرين عن القالب. هل تريد تحديث القالب ليطابقه؟',
  'templates.updatePrompt.update': 'تحديث القالب',
  'templates.updatePrompt.keep': 'الاحتفاظ بالقالب',
  'templates.saveAsTemplate.title': 'حفظ كقالب؟',
  'templates.saveAsTemplate.body':
    'احفظ هذا التمرين كقالب يمكنك بدؤه مرة أخرى من البدء السريع.',
  'templates.saveAsTemplate.save': 'حفظ القالب',
  'templates.saveAsTemplate.dismiss': 'ليس الآن',
  'templates.saveAsTemplate.errors.workout-not-finished':
    'أنهِ التمرين قبل حفظه كقالب.',
  'templates.saveAsTemplate.errors.workout-deleted':
    'حُذف هذا التمرين ولا يمكن حفظه.',
  'templates.saveAsTemplate.errors.owner-mismatch':
    'ينتمي هذا التمرين إلى حساب آخر.',
  'templates.saveAsTemplate.errors.exercises-required':
    'أضف تمرينًا واحدًا على الأقل قبل الحفظ.',
  'templates.saveAsTemplate.errors.template-limit':
    'تم الوصول إلى حد القوالب. قم بالترقية لإنشاء المزيد.',

  'exercises.title': 'التمارين',
  'exercises.searchPlaceholder': 'ابحث عن التمارين',
  'exercises.loading': 'جارٍ تحميل التمارين…',
  'exercises.custom': 'مخصص',
  'exercises.loadError': 'تعذّر تحميل التمارين من هذا الجهاز.',
  'exercises.saveError': 'تعذّر حفظ التمرين على هذا الجهاز.',
  'exercises.upgrade.title': 'تم بلوغ حد التمارين المخصصة',
  'exercises.upgrade.body':
    'تسمح خطتك بـ {cap} تمارين مخصصة. قم بالترقية لإنشاء المزيد. تمارينك المخصصة الحالية تبقى متاحة.',
  'templates.editor.exerciseFallback': 'تمرين',
  'templates.defaultTitle': 'قالب تمرين',
  'templates.exerciseCount': { other: '{count} تمرين' },
  'templates.setCount': { other: '{count} مجموعة' },
};
