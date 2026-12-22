import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createSingleFlight,
  getLocalWorkoutRepository,
  parseWeightInput,
  useOwnerUserId,
  workoutErrorMessage,
  type SetField,
  type WeightUnit,
  type WorkoutDetail,
  type WorkoutRepository,
} from '../../workouts';
import { HistoryDetailView } from '../../../../components/avuny/history/history-detail-view';
import { HistoryListView } from '../../../../components/avuny/history/history-list-view';
import { historyEntries, type HistoryEntry } from '../lib/history';
import { historyCopy, workoutCopy } from '../../../i18n/screen-copy';
import { createTranslator } from '../../../i18n/translate';

/**
 * History tab container: owns local data and error state, renders
 * pure views. Reads and writes local data only through the workout
 * repository (injectable for tests; by default the SQLite store on
 * the local DB, migration v5); routes stay thin.
 */
export default function HistoryScreen({
  repository: injectedRepository,
  ownerUserId: injectedOwnerUserId,
  locale,
}: {
  repository?: WorkoutRepository;
  /** Owner for scoping; explicit null = guest, omitted = local session. */
  ownerUserId?: string | null;
  locale?: 'en' | 'ar';
}) {
  // Copy resolves through the string catalogue (#131); the Arabic
  // entries are the shipped contracts strings carried across unchanged.
  const t = createTranslator(locale ?? 'en');
  const copy = historyCopy(t);
  const workoutErrors = workoutCopy(t).errors;
  const { ownerUserId, ownerReady } = useOwnerUserId(injectedOwnerUserId);
  const [details, setDetails] = useState<WorkoutDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // Delete confirm is single-flight, same double-tap class as the
  // workout discard confirm: a second tap while the first delete
  // persists is dropped, so it cannot surface a not-found error
  // after the delete succeeded.
  const deleteFlight = useRef(createSingleFlight()).current;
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
          setError(copy.errors.loadError);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [copy.errors.loadError, injectedRepository]);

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
        if (!cancelled) setError(copy.errors.loadError);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [copy.errors.loadError, reload]);

  const entries = historyEntries(
    details,
    new Date(),
    workoutCopy(t).workout.defaultTitle,
  );
  const selected: HistoryEntry | null =
    entries.find((entry) => entry.detail.workout.id === selectedId) ?? null;

  async function run(action: () => Promise<void>) {
    if (!repository) return;
    try {
      await action();
      setError(null);
      await reload();
    } catch (caught) {
      setError(workoutErrorMessage(caught, workoutErrors));
    }
  }

  function onSetFieldChange(setId: string, field: SetField, input: string) {
    if (!selected) return;
    const workoutId = selected.detail.workout.id;
    if (field === 'weightKg') {
      const parsed = parseWeightInput(input, weightUnit);
      if (!parsed.ok) {
        setError(workoutErrors.invalidWeight);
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
      setError(workoutErrors.invalidValue);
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
        copy={copy.detail}
        entry={selected}
        error={error}
        onBack={() => {
          setSelectedId(null);
          setConfirmingDelete(false);
        }}
        onCancelDelete={() => setConfirmingDelete(false)}
        onConfirmDelete={() => {
          const workoutId = selected.detail.workout.id;
          void deleteFlight(() =>
            run(async () => {
              await repository!.deleteHistoryWorkout(workoutId);
              setSelectedId(null);
              setConfirmingDelete(false);
            }),
          );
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
      copy={copy.list}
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
