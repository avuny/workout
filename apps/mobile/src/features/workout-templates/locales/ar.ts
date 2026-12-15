import type { WorkoutTemplateEditorCopy } from '../components/template-editor-view';
import type { WorkoutTemplateSaveAsTemplateCopy } from '../components/save-as-template-view';
import type { WorkoutTemplateListCopy } from '../components/template-list-view';
import type { WorkoutTemplateUpdatePromptCopy } from '../components/update-template-prompt-view';

/** Arabic strings; identical keys to `en.ts` (en/ar parity). */
export const workoutTemplatesAr: {
  list: WorkoutTemplateListCopy;
  editor: WorkoutTemplateEditorCopy;
  updatePrompt: WorkoutTemplateUpdatePromptCopy;
  saveAsTemplate: WorkoutTemplateSaveAsTemplateCopy;
} = {
  list: {
    quickStart: 'بدء سريع',
    myTemplates: 'قوالبي',
    exampleTemplates: 'قوالب أمثلة',
    loading: 'جارٍ تحميل القوالب…',
    emptyTitle: 'لا توجد قوالب بعد',
    emptyBody: 'أنشئ قالبًا مرة واحدة، ثم ابدأ التمارين منه.',
    examplesEmpty: 'لا توجد قوالب أمثلة بعد.',
    create: 'إنشاء قالب',
    start: 'بدء التمرين',
    edit: 'تعديل',
    limitReached: 'تم الوصول إلى حد القوالب. قم بالترقية لإنشاء المزيد.',
    loadError: 'تعذّر تحميل القوالب من هذا الجهاز.',
    startError: 'تعذّر بدء هذا التمرين. أنهِ التمرين الجاري أو تجاهله أولًا.',
    exerciseCount: (count) => `${count} تمرين`,
    setCount: (count) => `${count} مجموعة`,
  },
  editor: {
    titleLabel: 'عنوان القالب',
    notesLabel: 'ملاحظات',
    save: 'حفظ القالب',
    addExercise: 'إضافة تمرين',
    addSet: 'إضافة مجموعة',
    removeSet: 'إزالة المجموعة',
    cancel: 'إلغاء',
    removeExercise: 'إزالة',
    moveUp: 'تحريك لأعلى',
    moveDown: 'تحريك لأسفل',
    restSeconds: (seconds) => `راحة ${seconds} ث`,
    targetSets: (count) => `${count} مجموعة`,
    targetField: {
      weightKg: 'الوزن (كجم)',
      reps: 'التكرارات',
      durationSeconds: 'المدة (ثوانٍ)',
      distanceMeters: 'المسافة (متر)',
    },
    emptyExercises: 'أضف تمرينًا إلى هذا القالب.',
    discardTitle: 'تجاهل التغييرات؟',
    discardBody: 'يحتوي هذا القالب على تغييرات غير محفوظة.',
    keepEditing: 'متابعة التعديل',
    discard: 'تجاهل',
    saveError: 'تعذّر حفظ القالب على هذا الجهاز.',
    errors: {
      'title-required': 'العنوان مطلوب.',
      'exercises-required': 'أضف تمرينًا واحدًا على الأقل.',
      'rest-invalid': 'يجب أن تكون الراحة عددًا صحيحًا موجبًا من الثواني.',
      'unknown-exercise': 'تمرين غير معروف.',
      'weight-invalid': 'يجب أن يكون الوزن صفرًا أو أكثر.',
      'reps-invalid': 'يجب أن تكون التكرارات عددًا صحيحًا موجبًا.',
      'duration-invalid': 'يجب أن تكون المدة صفرًا أو أكثر من الثواني الصحيحة.',
      'distance-invalid': 'يجب أن تكون المسافة صفرًا أو أكثر.',
      'target-field-not-used': 'أحد الأهداف لا ينطبق على نوع هذا التمرين.',
      'example-read-only': 'قوالب الأمثلة للقراءة فقط.',
      'template-limit': 'تم الوصول إلى حد القوالب. قم بالترقية لإنشاء المزيد.',
      'owner-mismatch': 'ينتمي هذا القالب إلى حساب آخر.',
      'template-deleted': 'حُذف هذا القالب ولا يمكن تعديله.',
    },
  },
  updatePrompt: {
    title: (templateTitle) => `تحديث "${templateTitle}"؟`,
    body: 'اختلف هذا التمرين عن القالب. هل تريد تحديث القالب ليطابقه؟',
    update: 'تحديث القالب',
    keep: 'الاحتفاظ بالقالب',
  },
  saveAsTemplate: {
    title: 'حفظ كقالب؟',
    body: 'احفظ هذا التمرين كقالب يمكنك بدؤه مرة أخرى من البدء السريع.',
    save: 'حفظ القالب',
    dismiss: 'ليس الآن',
    errors: {
      'workout-not-finished': 'أنهِ التمرين قبل حفظه كقالب.',
      'workout-deleted': 'حُذف هذا التمرين ولا يمكن حفظه.',
      'owner-mismatch': 'ينتمي هذا التمرين إلى حساب آخر.',
      'exercises-required': 'أضف تمرينًا واحدًا على الأقل قبل الحفظ.',
      'template-limit': 'تم الوصول إلى حد القوالب. قم بالترقية لإنشاء المزيد.',
    },
  },
};
