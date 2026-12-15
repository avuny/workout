import type { Entitlements } from '@avuny/workout-contracts';
import { useEffect, useMemo, useState } from 'react';
import {
  checkCreation,
  defaultEntitlements,
  loadEffectiveEntitlements,
  upgradePromptEn,
} from '../../../entitlements';
import { CustomExerciseFormView } from '../components/custom-exercise-form-view';
import { ExerciseDetailView } from '../components/exercise-detail-view';
import { ExerciseListView } from '../components/exercise-list-view';
import type { Equipment, Muscle } from '../lib/enums';
import { filterExercises, type ExerciseRecents } from '../lib/exercise-list';
import { loadLocalSession } from '../../auth';
import { loadOwnerUserId } from '../lib/owner';
import { syncExerciseCatalog } from '../api/catalog-sync';
import { getLocalExerciseRepository } from '../lib/local-repository';
import {
  createCustomExercise,
  type CustomExerciseInput,
} from '../lib/custom-exercise';
import type { ExerciseRepository } from '../lib/repository';
import type { ExerciseListMode, LocalExercise } from '../types';

/**
 * Exercises tab container: owns local data and filter state, renders
 * pure views. Reads local data first; catalog delta fetch then runs
 * in the background (generated client) and refreshes the list only
 * if a delta landed. It never blocks this screen and offline is a
 * normal result.
 */
export default function ExercisesScreen({
  repository: injectedRepository,
  ownerUserId: injectedOwnerUserId,
  entitlements: suppliedEntitlements,
}: {
  repository?: ExerciseRepository;
  /** Owner for custom-row scoping; explicit null = guest, omitted = local session. */
  ownerUserId?: string | null;
  /**
   * Explicit entitlements (null = no gate, test seam). Omitted on
   * the default path: cached entitlements / guest-default
   * fallback gate custom-exercise creation (Slice 7, #15).
   */
  entitlements?: Entitlements | null;
}) {
  const [repository, setRepository] = useState<ExerciseRepository | null>(
    injectedRepository ?? null,
  );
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
  const [ownerUserId, setOwnerUserId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Default path: SQLite catalog store on the local DB, seeded
        // once on first launch. Local only; never waits on network.
        const repo = injectedRepository ?? (await getLocalExerciseRepository());
        // Custom rows are owner-scoped; guest (no session) sees
        // catalog + guest-owned custom only. Local session read only.
        const ownerUserId = await loadOwnerUserId(
          injectedOwnerUserId,
          loadLocalSession,
        );
        if (cancelled) return;
        setOwnerUserId(ownerUserId);
        setRepository(repo);
        const [rows, viewed] = await Promise.all([
          repo.list(ownerUserId),
          repo.recents(ownerUserId),
        ]);
        if (cancelled) return;
        setExercises(rows);
        setRecents(viewed);
        // Background delta fetch from catalog_state.version; local
        // rows above already rendered. Default (SQLite) path only —
        // injected repositories in tests/previews stay network-free.
        if (!injectedRepository) {
          const localRepo = await getLocalExerciseRepository();
          const result = await syncExerciseCatalog(localRepo);
          if (!cancelled && result.status === 'updated') {
            const [freshRows, freshRecents] = await Promise.all([
              repo.list(ownerUserId),
              repo.recents(ownerUserId),
            ]);
            if (!cancelled) {
              setExercises(freshRows);
              setRecents(freshRecents);
            }
          }
        }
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
  }, [injectedRepository, injectedOwnerUserId]);

  const visible = useMemo(
    () =>
      filterExercises(exercises, { query, equipment, muscle, mode }, recents),
    [exercises, query, equipment, muscle, mode, recents],
  );

  async function onSelect(exercise: LocalExercise) {
    const viewedAt = new Date().toISOString();
    if (repository) {
      await repository.recordView(exercise.id, viewedAt);
      setSelectedImageUri(await repository.cachedImageUri(exercise, viewedAt));
    }
    setRecents((current) => ({ ...current, [exercise.id]: viewedAt }));
    setSelected(exercise);
  }

  async function onCreateCustom(input: CustomExerciseInput) {
    if (!repository) return;
    // Slice 7 (#15): max-custom-exercises gates new creation only;
    // existing custom rows stay listed/editable after a downgrade.
    // Injected repositories (tests) skip the local-cache load
    // unless entitlements are supplied explicitly, mirroring the
    // catalog-sync default-path rule above.
    const entitlements =
      suppliedEntitlements !== undefined
        ? suppliedEntitlements
        : injectedRepository
          ? null
          : await loadEffectiveEntitlements(ownerUserId).catch(() =>
              defaultEntitlements(new Date()),
            );
    if (entitlements) {
      const customCount = exercises.filter(
        (row) =>
          row.isCustom &&
          row.deletedAt === null &&
          row.ownerUserId === ownerUserId,
      ).length;
      const decision = checkCreation(
        entitlements,
        'max-custom-exercises',
        customCount,
      );
      if (!decision.allowed) {
        const prompt = upgradePromptEn['max-custom-exercises'];
        setCreateError(`${prompt.title}. ${prompt.body(decision.cap)}`);
        return;
      }
    }
    setCreateError(null);
    const exercise = createCustomExercise(
      input,
      globalThis.crypto.randomUUID(),
      new Date().toISOString(),
      ownerUserId,
    );
    // Local DB first (offline is normal); sync is background, Slice 8.
    await repository.createCustom(exercise);
    setExercises(await repository.list(ownerUserId));
    setCreating(false);
    setQuery(exercise.name);
  }

  if (creating) {
    return (
      <CustomExerciseFormView
        copy={{
          title: 'New custom exercise',
          namePlaceholder: 'Name',
          equipment: 'Equipment',
          primaryMuscle: 'Primary muscle',
          secondaryMuscles: 'Secondary muscles',
          type: 'Type',
          save: 'Save',
          cancel: 'Cancel',
        }}
        error={createError}
        onCancel={() => {
          setCreating(false);
          setCreateError(null);
        }}
        onSave={(input) => void onCreateCustom(input)}
      />
    );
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
        create: 'New custom exercise',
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
      onCreate={() => setCreating(true)}
      onSelect={(exercise) => void onSelect(exercise)}
      query={query}
    />
  );
}
