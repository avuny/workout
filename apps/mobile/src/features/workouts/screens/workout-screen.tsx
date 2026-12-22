import { useCallback, useEffect, useRef, useState } from 'react';
import { ExercisePickerView } from '../../../../components/avuny/workouts/exercise-picker-view';
import { WorkoutView } from '../../../../components/avuny/workouts/workout-view';
import type {
  ExercisePickerSource,
  WorkoutRepository,
} from '../lib/repository';
import { useOwnerUserId } from '../hooks/use-owner-user-id';
import { createSingleFlight } from '../lib/in-flight';
import { getLocalWorkoutRepository } from '../lib/local-repository';
import type { SetField } from '../lib/set-inputs';
import { parseWeightInput } from '../lib/units';
import { canAddExercise } from '../lib/workout-logic';
import { useEffectiveEntitlements } from '../../../entitlements';
import { workoutErrorMessage } from '../lib/error-copy';
import { workoutCopy } from '../../../i18n/screen-copy';
import { createTranslator } from '../../../i18n/translate';
import type {
  Entitlements,
  Exercise,
  SetMeasurements,
  WeightUnit,
  WorkoutDetail,
  WorkoutSet,
} from '../types';

/**
 * Workout tab container: owns local data, entitlement and error state,
 * renders pure views. Every mutation writes through the repository
 * first and renders the persisted detail it returns; no screen state
 * is the source of truth and nothing here awaits the network.
 *
 * The repository and picker source are injectable for tests; by
 * default both are the SQLite workout store on the local DB
 * (migration v5), whose picker reads the Slice 3 `exercises` table
 * (migration v4) owner-scoped. Routes stay thin and decide
 * navigation through `onFinished`.
 */
export default function WorkoutScreen({
  repository: injectedRepository,
  pickerSource: injectedPickerSource,
  ownerUserId: injectedOwnerUserId,
  entitlements: suppliedEntitlements,
  locale,
  onFinished,
}: {
  repository?: WorkoutRepository;
  pickerSource?: ExercisePickerSource;
  /** Owner for scoping; explicit null = guest, omitted = local session. */
  ownerUserId?: string | null;
  /**
   * Explicit entitlements (null = no gate, test seam). Omitted on
   * the default path: the cached entitlements / guest-default
   * fallback gate adding exercises (Slice 7, #15).
   */
  entitlements?: Entitlements | null;
  locale?: 'en' | 'ar';
  onFinished?: (detail: WorkoutDetail) => void;
}) {
  // Copy resolves through the string catalogue (#131), not a contracts
  // locale object picked by locale; Arabic entries are the shipped
  // contracts strings carried across unchanged.
  const copy = workoutCopy(createTranslator(locale ?? 'en'));
  const entitlements = useEffectiveEntitlements(
    injectedOwnerUserId,
    suppliedEntitlements,
    !injectedRepository,
  );
  const { ownerUserId, ownerReady } = useOwnerUserId(injectedOwnerUserId);
  const [detail, setDetail] = useState<WorkoutDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [hints, setHints] = useState<
    Record<string, readonly SetMeasurements[]>
  >({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerExercises, setPickerExercises] = useState<Exercise[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const mounted = useRef(true);
  // Double-tap guards: picker select and discard confirm drop a
  // second tap while the first is persisting (see lib/in-flight).
  const pickerSelectFlight = useRef(createSingleFlight()).current;
  const discardFlight = useRef(createSingleFlight()).current;
  const startFlight = useRef(createSingleFlight()).current;
  const finishFlight = useRef(createSingleFlight()).current;
  const [repository, setRepository] = useState<WorkoutRepository | null>(
    injectedRepository ?? null,
  );
  const [pickerSource, setPickerSource] = useState<ExercisePickerSource | null>(
    injectedPickerSource ?? null,
  );

  useEffect(() => {
    if (injectedRepository && injectedPickerSource) return;
    let cancelled = false;
    getLocalWorkoutRepository()
      .then((local) => {
        if (cancelled) return;
        setRepository((current) => current ?? local);
        setPickerSource((current) => current ?? local);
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
  }, [copy.errors.loadError, injectedPickerSource, injectedRepository]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const loadHints = useCallback(
    async (next: WorkoutDetail | null) => {
      if (!next || !repository) {
        setHints({});
        return;
      }
      const entries = await Promise.all(
        next.exercises.map(
          async (entry) =>
            [
              entry.exercise.id,
              await repository.previousHints(
                ownerUserId,
                entry.exercise.id,
                next.workout.id,
              ),
            ] as const,
        ),
      );
      if (mounted.current) setHints(Object.fromEntries(entries));
    },
    [ownerUserId, repository],
  );

  const apply = useCallback(
    async (next: WorkoutDetail | null) => {
      if (!mounted.current) return;
      setDetail(next);
      setError(null);
      await loadHints(next);
    },
    [loadHints],
  );

  useEffect(() => {
    if (!repository || !ownerReady) return;
    let cancelled = false;
    (async () => {
      try {
        const [active, unit] = await Promise.all([
          repository.getActiveWorkout(ownerUserId),
          repository.getWeightUnit(),
        ]);
        if (cancelled) return;
        setWeightUnit(unit);
        await apply(active);
      } catch {
        if (!cancelled) setError(copy.errors.loadError);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apply, copy.errors.loadError, ownerReady, ownerUserId, repository]);

  async function run(action: () => Promise<WorkoutDetail | null>) {
    if (!repository) return;
    try {
      await apply(await action());
    } catch (caught) {
      // The user gets one sentence; the log gets the error. Without this the
      // only record of a failed write on a device is a sentence that says
      // nothing about which write or why, which is how a logging loop can be
      // broken on every device and look fine everywhere else.
      console.error(
        '[workout] write failed',
        String(caught),
        caught instanceof Error ? caught.stack : '',
      );
      setError(workoutErrorMessage(caught, copy.errors));
    }
  }

  async function openPicker() {
    if (!detail || !pickerSource) return;
    // Live entries only: tombstoned exercises never count toward
    // the limit, so removing one frees a slot after a downgrade.
    const liveCount = detail.exercises.filter(
      (entry) => entry.workoutExercise.deletedAt === null,
    ).length;
    const decision = canAddExercise(liveCount, entitlements);
    if (!decision.allowed) {
      setError(copy.errors.exerciseLimit(decision.limit));
      return;
    }
    setError(null);
    setPickerOpen(true);
    setPickerLoading(true);
    try {
      setPickerExercises(await pickerSource.listPickerExercises(ownerUserId));
    } catch {
      setError(copy.errors.pickerLoadError);
    } finally {
      setPickerLoading(false);
    }
  }

  function onSetFieldChange(setId: string, field: SetField, input: string) {
    if (!detail || !repository) return;
    const workoutId = detail.workout.id;
    if (field === 'weightKg') {
      const parsed = parseWeightInput(input, weightUnit);
      if (!parsed.ok) {
        setError(copy.errors.invalidWeight);
        return;
      }
      void run(() =>
        repository.updateSet(workoutId, setId, { weightKg: parsed.weightKg }),
      );
      return;
    }
    const trimmed = input.trim();
    const value = trimmed === '' ? null : Number(trimmed.replace(',', '.'));
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      setError(copy.errors.invalidValue);
      return;
    }
    void run(() => repository.updateSet(workoutId, setId, { [field]: value }));
  }

  const repo = repository;
  if (pickerOpen) {
    return (
      <ExercisePickerView
        copy={copy.picker}
        error={error}
        exercises={pickerExercises}
        loading={pickerLoading}
        onClose={() => setPickerOpen(false)}
        onQueryChange={setPickerQuery}
        onSelect={(exercise) => {
          if (!detail) return;
          const workoutId = detail.workout.id;
          // Close only on success (spec R4 pattern): a failed add
          // keeps the picker open with the error in context. A
          // double-tap while the add persists is dropped.
          // Re-check at write time, not only when the picker
          // opened: the count may have moved since. Blocked stays
          // in the picker with the upgrade prompt; nothing writes.
          const liveCount = detail.exercises.filter(
            (entry) => entry.workoutExercise.deletedAt === null,
          ).length;
          const decision = canAddExercise(liveCount, entitlements);
          if (!decision.allowed) {
            setError(copy.errors.exerciseLimit(decision.limit));
            return;
          }
          void pickerSelectFlight(() =>
            run(async () => {
              const next = await repo!.addExercise(workoutId, exercise.id);
              setPickerOpen(false);
              return next;
            }),
          );
        }}
        query={pickerQuery}
      />
    );
  }

  return (
    <WorkoutView
      confirmingDiscard={confirmingDiscard}
      copy={copy.workout}
      detail={detail}
      error={error}
      hintsByExerciseId={hints}
      loading={loading}
      onAddExercise={() => void openPicker()}
      onAddSet={(workoutExerciseId) => {
        if (detail)
          void run(() => repo!.addSet(detail.workout.id, workoutExerciseId));
      }}
      onCancelDiscard={() => setConfirmingDiscard(false)}
      onConfirmDiscard={() => {
        if (!detail) return;
        const workoutId = detail.workout.id;
        // Destructive confirm closes only on success (spec R4,
        // same pattern as History delete): a failed discard keeps
        // the confirm open with the error shown. A double-tap while
        // the discard persists is dropped, so no status-guard error
        // surfaces after the first discard succeeded.
        void discardFlight(() =>
          run(async () => {
            await repo!.discardWorkout(workoutId);
            setConfirmingDiscard(false);
            return null;
          }),
        );
      }}
      onDiscard={() => setConfirmingDiscard(true)}
      onFinish={() => {
        if (!detail) return;
        const workoutId = detail.workout.id;
        // Single-flight like picker/discard: a double-tap while the
        // finish persists is dropped, so it cannot surface a
        // status-guard error (or fire onFinished twice, which the
        // save-as-template / update-template prompt mount will key
        // off) after the first finish succeeded.
        void finishFlight(() =>
          run(async () => {
            const finished = await repo!.finishWorkout(workoutId);
            onFinished?.(finished);
            return null;
          }),
        );
      }}
      onMoveExercise={(workoutExerciseId, toIndex) => {
        if (detail)
          void run(() =>
            repo!.moveExercise(detail.workout.id, workoutExerciseId, toIndex),
          );
      }}
      onRemoveExercise={(workoutExerciseId) => {
        if (detail)
          void run(() =>
            repo!.removeExercise(detail.workout.id, workoutExerciseId),
          );
      }}
      onRemoveSet={(setId) => {
        if (detail) void run(() => repo!.removeSet(detail.workout.id, setId));
      }}
      onSetFieldChange={onSetFieldChange}
      onSkipRest={() => {
        if (detail) void run(() => repo!.skipRest(detail.workout.id));
      }}
      onStart={() =>
        // Single-flight: a double-tap must not surface the
        // one-active-workout guard after the first start succeeded.
        void startFlight(() => run(() => repo!.startWorkout(ownerUserId)))
      }
      onToggleSetComplete={(set: WorkoutSet) => {
        if (!detail) return;
        void run(() =>
          set.completedAt
            ? repo!.uncompleteSet(detail.workout.id, set.id)
            : repo!.completeSet(detail.workout.id, set.id),
        );
      }}
      onWeightUnitChange={(unit) => {
        const previous = weightUnit;
        setWeightUnit(unit);
        void repo!.setWeightUnit(unit).catch(() => {
          // Persisted setting is the truth: revert the optimistic
          // toggle (unless a newer toggle superseded it).
          setWeightUnit((current) => (current === unit ? previous : current));
          setError(copy.errors.settingSaveError);
        });
      }}
      weightUnit={weightUnit}
    />
  );
}
