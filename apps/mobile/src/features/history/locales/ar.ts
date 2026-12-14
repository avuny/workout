import type { HistoryDetailCopy } from '../components/history-detail-view';
import type { HistoryListCopy } from '../components/history-list-view';

/** Arabic strings; identical keys to `en.ts` (en/ar parity). */
export const historyAr: {
  list: HistoryListCopy;
  detail: HistoryDetailCopy;
  errors: { loadError: string };
} = {
  list: {
    title: 'السجل',
    loading: 'جارٍ تحميل السجل…',
    empty: 'لا توجد تمارين منتهية بعد. أنهِ تمرينًا وسيظهر هنا.',
    exercises: 'تمارين',
    sets: 'مجموعات',
    volume: 'الحجم',
  },
  detail: {
    back: 'عودة إلى السجل',
    titleLabel: 'العنوان',
    saveTitle: 'حفظ العنوان',
    delete: 'حذف التمرين',
    deleteConfirm: 'حذف هذا التمرين من السجل؟',
    deleteYes: 'حذف',
    deleteNo: 'الاحتفاظ بالتمرين',
    completed: 'تم',
    weightKg: 'كغ',
    weightLb: 'رطل',
    reps: 'التكرارات',
    durationSeconds: 'الثواني',
    distanceMeters: 'الأمتار',
  },
  errors: { loadError: 'تعذّر تحميل السجل من هذا الجهاز.' },
};
