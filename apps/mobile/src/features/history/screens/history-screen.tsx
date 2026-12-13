import { useCallback, useEffect, useState } from 'react';
import {
  getLocalWorkoutRepository,
  parseWeightInput,
  useOwnerUserId,
  type SetField,
  type WeightUnit,
  type WorkoutDetail,
  type WorkoutRepository,
} from '../../workouts';
import { HistoryDetailView } from '../components/history-detail-view';
import { HistoryListView } from '../components/history-list-view';
import { historyEntries, type HistoryEntry } from '../lib/history';

/**
 * History tab container: owns local data and error state, renders
 * pure views. Reads and writes local data only through the workout
 * repository (injectable for tests; by default the SQLite store on
 * the local DB, migration v5); routes stay thin.
 */
export default function HistoryScreen({
  repository: injectedRepository,
  ownerUserId: injectedOwnerUserId,
}: {
  repository?: WorkoutRepository;
  /** Owner for scoping; explicit null = guest, omitted = local session. */
  ownerUserId?: string | null;
}) {
  const { ownerUserId, ownerReady } = useOwnerUserId(injectedOwnerUserId);
  const [details, setDetails] = useState<WorkoutDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [repository, setRepository] = useState<WorkoutRepository | null>(
    injectedRepository ?? null,
  );

  useEffect(() => {
    if (injectedRepository) return;
    let cancelled = false;
    getLocalWorkoutRepository()
      .then((local) => {
        if (!cancelled) setRepository(local);
      })
      .catch(() => {
        if (!cancelled) {
          setError('History could not be loaded from this device.');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [injectedRepository]);

  const reload = useCallback(async () => {
    if (!repository || !ownerReady) return;
    const [history, unit] = await Promise.all([
      repository.listHistory(ownerUserId),
      repository.getWeightUnit(),
    ]);
    setDetails(history);
    setWeightUnit(unit);
  }, [ownerReady, ownerUserId, repository]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await reload();
      } catch {
        if (!cancelled)
          setError('History could not be loaded from this device.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const entries = historyEntries(details, new Date());
  const selected: HistoryEntry | null =
    entries.find((entry) => entry.detail.workout.id === selectedId) ?? null;

  async function run(action: () => Promise<void>) {
    if (!repository) return;
    try {
      await action();
      setError(null);
      await reload();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'That change could not be saved on this device.',
      );
    }
  }

  function onSetFieldChange(setId: string, field: SetField, input: string) {
    if (!selected) return;
    const workoutId = selected.detail.workout.id;
    if (field === 'weightKg') {
      const parsed = parseWeightInput(input, weightUnit);
      if (!parsed.ok) {
        setError('Enter a valid weight.');
        return;
      }
      void run(async () => {
        await repository!.updateSet(workoutId, setId, {
          weightKg: parsed.weightKg,
        });
      });
      return;
    }
    const trimmed = input.trim();
    const value = trimmed === '' ? null : Number(trimmed.replace(',', '.'));
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      setError('Enter a valid value.');
      return;
    }
    void run(async () => {
      await repository!.updateSet(workoutId, setId, { [field]: value });
    });
  }

  if (selected) {
    return (
      <HistoryDetailView
        confirmingDelete={confirmingDelete}
        copy={{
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
        }}
        entry={selected}
        error={error}
        onBack={() => {
          setSelectedId(null);
          setConfirmingDelete(false);
        }}
        onCancelDelete={() => setConfirmingDelete(false)}
        onConfirmDelete={() => {
          const workoutId = selected.detail.workout.id;
          void run(async () => {
            await repository!.deleteHistoryWorkout(workoutId);
            setSelectedId(null);
            setConfirmingDelete(false);
          });
        }}
        onDelete={() => setConfirmingDelete(true)}
        onSaveTitle={() => {
          const workoutId = selected.detail.workout.id;
          const title = titleDraft.trim();
          void run(async () => {
            await repository!.renameWorkout(workoutId, title || null);
          });
        }}
        onSetFieldChange={onSetFieldChange}
        onTitleDraftChange={setTitleDraft}
        titleDraft={titleDraft}
        weightUnit={weightUnit}
      />
    );
  }

  return (
    <HistoryListView
      copy={{
        title: 'History',
        loading: 'Loading history…',
        empty: 'No finished workouts yet. Finish a workout and it lands here.',
        exercises: 'exercises',
        sets: 'sets',
        volume: 'Volume',
      }}
      entries={entries}
      error={error}
      loading={loading}
      onSelect={(entry) => {
        setSelectedId(entry.detail.workout.id);
        setTitleDraft(entry.detail.workout.title ?? '');
        setConfirmingDelete(false);
      }}
      weightUnit={weightUnit}
    />
  );
}
