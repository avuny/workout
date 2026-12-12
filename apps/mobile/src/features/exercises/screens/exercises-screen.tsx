import { useEffect, useMemo, useState } from 'react';
import { ExerciseDetailView } from '../components/exercise-detail-view';
import { ExerciseListView } from '../components/exercise-list-view';
import type { Equipment, Muscle } from '../lib/enums';
import { filterExercises, type ExerciseRecents } from '../lib/exercise-list';
import {
  createSeedExerciseRepository,
  type ExerciseRepository,
} from '../lib/repository';
import type { ExerciseListMode, LocalExercise } from '../types';

/**
 * Exercises tab container: owns local data and filter state, renders
 * pure views. Reads local data only; catalog delta fetch is background
 * work that lands with the server catalog and never blocks this screen.
 */
export default function ExercisesScreen({
  repository = createSeedExerciseRepository(),
}: {
  repository?: ExerciseRepository;
}) {
  const [exercises, setExercises] = useState<LocalExercise[]>([]);
  const [recents, setRecents] = useState<ExerciseRecents>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<ExerciseListMode>('alphabetical');
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [selected, setSelected] = useState<LocalExercise | null>(null);
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rows, viewed] = await Promise.all([
          repository.list(),
          repository.recents(),
        ]);
        if (cancelled) return;
        setExercises(rows);
        setRecents(viewed);
      } catch {
        if (!cancelled)
          setError('Exercises could not be loaded from this device.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repository]);

  const visible = useMemo(
    () =>
      filterExercises(exercises, { query, equipment, muscle, mode }, recents),
    [exercises, query, equipment, muscle, mode, recents],
  );

  async function onSelect(exercise: LocalExercise) {
    const viewedAt = new Date().toISOString();
    await repository.recordView(exercise.id, viewedAt);
    setRecents((current) => ({ ...current, [exercise.id]: viewedAt }));
    setSelectedImageUri(await repository.cachedImageUri(exercise));
    setSelected(exercise);
  }

  if (selected) {
    return (
      <ExerciseDetailView
        copy={{
          back: 'Back to exercises',
          equipment: 'Equipment',
          primaryMuscle: 'Primary muscle',
          secondaryMuscles: 'Secondary muscles',
          type: 'Type',
          noImage: 'No image available offline',
          custom: 'Custom',
        }}
        exercise={selected}
        imageUri={selectedImageUri}
        onBack={() => setSelected(null)}
      />
    );
  }

  return (
    <ExerciseListView
      copy={{
        title: 'Exercises',
        searchPlaceholder: 'Search exercises',
        alphabetical: 'Alphabetical',
        recent: 'Recent',
        allEquipment: 'All equipment',
        allMuscles: 'All muscles',
        loading: 'Loading exercises…',
        empty: 'No exercises match. Try a different search or filter.',
        custom: 'Custom',
      }}
      equipment={equipment}
      error={error}
      exercises={visible}
      loading={loading}
      mode={mode}
      muscle={muscle}
      onEquipmentChange={setEquipment}
      onModeChange={setMode}
      onMuscleChange={setMuscle}
      onQueryChange={setQuery}
      onSelect={(exercise) => void onSelect(exercise)}
      query={query}
    />
  );
}
