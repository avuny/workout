import type { HistoryDetailCopy } from '../components/history-detail-view';
import type { HistoryListCopy } from '../components/history-list-view';

/** English strings; `ar.ts` carries identical keys (en/ar parity). */
export const historyEn: {
  list: HistoryListCopy;
  detail: HistoryDetailCopy;
  errors: { loadError: string };
} = {
  list: {
    title: 'History',
    loading: 'Loading history…',
    empty: 'No finished workouts yet. Finish a workout and it lands here.',
    exercises: 'exercises',
    sets: 'sets',
    volume: 'Volume',
  },
  detail: {
    back: 'Back to history',
    titleLabel: 'Title',
    saveTitle: 'Save title',
    delete: 'Delete workout',
    deleteConfirm: 'Delete this workout from history?',
    deleteYes: 'Delete',
    deleteNo: 'Keep workout',
    completed: 'Done',
    weightKg: 'kg',
    weightLb: 'lb',
    reps: 'Reps',
    durationSeconds: 'Seconds',
    distanceMeters: 'Metres',
  },
  errors: { loadError: 'History could not be loaded from this device.' },
};
