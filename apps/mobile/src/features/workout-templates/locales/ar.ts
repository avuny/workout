import type { WorkoutTemplateEditorCopy } from '../components/template-editor-view';
import type { WorkoutTemplateListCopy } from '../components/template-list-view';

/** Arabic strings; identical keys to `en.ts` (en/ar parity). */
export const workoutTemplatesAr: {
  list: WorkoutTemplateListCopy;
  editor: WorkoutTemplateEditorCopy;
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
    exerciseCount: (count) => `${count} تمرين`,
    setCount: (count) => `${count} مجموعة`,
  },
  editor: {
    titleLabel: 'عنوان القالب',
    notesLabel: 'ملاحظات',
    save: 'حفظ القالب',
    cancel: 'إلغاء',
    removeExercise: 'إزالة',
    moveUp: 'تحريك لأعلى',
    moveDown: 'تحريك لأسفل',
    restSeconds: (seconds) => `راحة ${seconds} ث`,
    targetSets: (count) => `${count} مجموعة`,
    emptyExercises: 'أضف تمرينًا إلى هذا القالب.',
    discardTitle: 'تجاهل التغييرات؟',
    discardBody: 'يحتوي هذا القالب على تغييرات غير محفوظة.',
    keepEditing: 'متابعة التعديل',
    discard: 'تجاهل',
    saveError: 'تعذّر حفظ القالب على هذا الجهاز.',
  },
};
