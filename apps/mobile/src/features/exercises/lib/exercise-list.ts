import type { ExerciseListMode, LocalExercise } from '../types';
import type { Equipment, Muscle } from './enums';

export interface ExerciseListFilters {
  /** Name substring, case-insensitive. Empty matches everything. */
  query: string;
  equipment: Equipment | null;
  /** Matches primary or any secondary muscle. */
  muscle: Muscle | null;
  mode: ExerciseListMode;
}

/** exercise_id -> viewed_at ISO timestamp, from the local exercise_recents table. */
export type ExerciseRecents = Readonly<Record<string, string>>;

function byName(a: LocalExercise, b: LocalExercise): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}

/**
 * Offline list semantics (posted shape, issue #18): tombstones excluded,
 * alphabetical is name ascending case-insensitive, recent is viewed_at
 * descending then name, and exercises never viewed sort after viewed
 * ones in recent mode. Pure: the screen reads local rows, this decides
 * what shows. No network is ever involved.
 */
export function filterExercises(
  exercises: readonly LocalExercise[],
  filters: ExerciseListFilters,
  recents: ExerciseRecents = {},
): LocalExercise[] {
  const query = filters.query.trim().toLowerCase();
  const visible = exercises.filter((exercise) => {
    if (exercise.deletedAt !== null) return false;
    if (query && !exercise.name.toLowerCase().includes(query)) return false;
    if (filters.equipment && exercise.equipment !== filters.equipment)
      return false;
    if (
      filters.muscle &&
      exercise.primaryMuscle !== filters.muscle &&
      !exercise.secondaryMuscles.includes(filters.muscle)
    ) {
      return false;
    }
    return true;
  });

  if (filters.mode === 'alphabetical') return visible.sort(byName);

  return visible.sort((a, b) => {
    const viewedA = recents[a.id];
    const viewedB = recents[b.id];
    if (viewedA && viewedB)
      return viewedB.localeCompare(viewedA) || byName(a, b);
    if (viewedA) return -1;
    if (viewedB) return 1;
    return byName(a, b);
  });
}
