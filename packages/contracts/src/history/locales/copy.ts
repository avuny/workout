/**
 * Copy shapes for the history feature. They live with the copy rather than in
 * the app's view components: a shared package cannot import its types back
 * out of a React Native screen.
 */
export interface HistoryDetailCopy {
  back: string;
  titleLabel: string;
  saveTitle: string;
  delete: string;
  deleteConfirm: string;
  deleteYes: string;
  deleteNo: string;
  completed: string;
  weightKg: string;
  weightLb: string;
  reps: string;
  durationSeconds: string;
  distanceMeters: string;
}

export interface HistoryListCopy {
  title: string;
  loading: string;
  empty: string;
  exercises: string;
  sets: string;
  volume: string;
}
