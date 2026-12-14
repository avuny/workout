import type { ExercisePickerCopy } from '../components/exercise-picker-view';
import type { MinimizedWorkoutBarCopy } from '../components/minimized-workout-bar';
import type { WorkoutCopy } from '../components/workout-view';
import type { WorkoutErrorCopy } from '../lib/error-copy';

/** Arabic strings; identical keys to `en.ts` (en/ar parity). */
export const workoutsAr: {
  workout: WorkoutCopy;
  picker: ExercisePickerCopy;
  bar: MinimizedWorkoutBarCopy;
  errors: WorkoutErrorCopy;
} = {
  workout: {
    title: 'التمرين',
    loading: 'جارٍ تحميل التمرين…',
    empty: 'لا يوجد تمرين قيد التنفيذ.',
    start: 'ابدأ التمرين',
    addExercise: 'أضف تمرينًا',
    addSet: 'أضف مجموعة',
    remove: 'إزالة',
    moveUp: 'أعلى',
    moveDown: 'أسفل',
    complete: 'إكمال',
    completed: 'تم',
    finish: 'إنهاء التمرين',
    discard: 'تجاهل التمرين',
    discardConfirm: 'تجاهل هذا التمرين؟ لا يمكن التراجع عن هذا.',
    discardYes: 'تجاهل',
    discardNo: 'الاحتفاظ بالتمرين',
    rest: 'راحة',
    skipRest: 'تخطي الراحة',
    previous: 'السابق',
    weightKg: 'كغ',
    weightLb: 'رطل',
    reps: 'التكرارات',
    durationSeconds: 'الثواني',
    distanceMeters: 'الأمتار',
  },
  picker: {
    title: 'أضف تمرينًا',
    searchPlaceholder: 'ابحث عن التمارين',
    loading: 'جارٍ تحميل التمارين…',
    empty: 'لا توجد تمارين مطابقة. جرّب بحثًا مختلفًا.',
    custom: 'مخصص',
    close: 'إغلاق',
  },
  bar: { inProgress: 'تمرين قيد التنفيذ', rest: 'راحة' },
  errors: {
    'active-workout-exists': 'يوجد تمرين قيد التنفيذ بالفعل.',
    'workout-not-found': 'تعذّر العثور على هذا التمرين على هذا الجهاز.',
    'exercise-not-found': 'تعذّر العثور على هذا التمرين على هذا الجهاز.',
    'set-not-found': 'تعذّر العثور على هذه المجموعة على هذا الجهاز.',
    'set-incomplete': 'أكمل قياسات المجموعة أولًا.',
    'set-invalid': 'قيم هذه المجموعة غير صالحة لهذا التمرين.',
    'rest-invalid': 'يجب أن تكون الراحة عددًا صحيحًا موجبًا من الثواني.',
    'position-invalid': 'هذا الموضع غير صالح.',
    'workout-not-active': 'لم يعد هذا التمرين قيد التنفيذ.',
    'workout-not-finished': 'لم يتم إنهاء هذا التمرين.',
    saveError: 'تعذّر حفظ هذا التغيير على هذا الجهاز.',
    loadError: 'تعذّر تحميل تمرينك من هذا الجهاز.',
    pickerLoadError: 'تعذّر تحميل التمارين من هذا الجهاز.',
    invalidWeight: 'أدخل وزنًا صالحًا.',
    invalidValue: 'أدخل قيمة صالحة.',
    settingSaveError: 'تعذّر حفظ هذا الإعداد على هذا الجهاز.',
    exerciseLimit: (limit) =>
      `تسمح خطتك بـ ${limit} تمارين في التمرين الواحد. قم بالترقية لإضافة المزيد.`,
  },
};
