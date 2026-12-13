import { useCallback, useEffect, useRef, useState } from 'react';
import { ExercisePickerView } from '../components/exercise-picker-view';
import { WorkoutView } from '../components/workout-view';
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
  entitlements = null,
  onFinished,
}: {
  repository?: WorkoutRepository;
  pickerSource?: ExercisePickerSource;
  /** Owner for scoping; explicit null = guest, omitted = local session. */
  ownerUserId?: string | null;
  entitlements?: Entitlements | null;
  onFinished?: (detail: WorkoutDetail) => void;
}) {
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
  const [now, setNow] = useState(() => new Date());
  const mounted = useRef(true);
  // Double-tap guards: picker select and discard confirm drop a
  // second tap while the first is persisting (see lib/in-flight).
  const pickerSelectFlight = useRef(createSingleFlight()).current;
  const discardFlight = useRef(createSingleFlight()).current;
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
          setError('Your workout could not be loaded from this device.');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [injectedPickerSource, injectedRepository]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Display tick only: elapsed and rest derive from persisted
  // timestamps, so a missed tick or a relaunch cannot drift them.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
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
        if (!cancelled)
          setError('Your workout could not be loaded from this device.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apply, ownerReady, ownerUserId, repository]);

  async function run(action: () => Promise<WorkoutDetail | null>) {
    if (!repository) return;
    try {
      await apply(await action());
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'That change could not be saved on this device.',
      );
    }
  }

  async function openPicker() {
    if (!detail || !pickerSource) return;
    const decision = canAddExercise(detail.exercises.length, entitlements);
    if (!decision.allowed) {
      setError(
        `Your plan allows ${decision.limit} exercises per workout. Upgrade to add more.`,
      );
      return;
    }
    setError(null);
    setPickerOpen(true);
    setPickerLoading(true);
    try {
      setPickerExercises(await pickerSource.listPickerExercises(ownerUserId));
    } catch {
      setError('Exercises could not be loaded from this device.');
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
        setError('Enter a valid weight.');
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
      setError('Enter a valid value.');
      return;
    }
    void run(() => repository.updateSet(workoutId, setId, { [field]: value }));
  }

  const repo = repository;
  if (pickerOpen) {
    return (
      <ExercisePickerView
        copy={{
          title: 'Add exercise',
          searchPlaceholder: 'Search exercises',
          loading: 'Loading exercises…',
          empty: 'No exercises match. Try a different search.',
          custom: 'Custom',
          close: 'Close',
        }}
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
      copy={{
        title: 'Workout',
        loading: 'Loading workout…',
        empty: 'No workout in progress.',
        start: 'Start workout',
        addExercise: 'Add exercise',
        addSet: 'Add set',
        remove: 'Remove',
        moveUp: 'Up',
        moveDown: 'Down',
        complete: 'Complete',
        completed: 'Done',
        finish: 'Finish workout',
        discard: 'Discard workout',
        discardConfirm: 'Discard this workout? This cannot be undone.',
        discardYes: 'Discard',
        discardNo: 'Keep workout',
        rest: 'Rest',
        skipRest: 'Skip rest',
        previous: 'Prev',
        weightKg: 'kg',
        weightLb: 'lb',
        reps: 'Reps',
        durationSeconds: 'Seconds',
        distanceMeters: 'Metres',
      }}
      detail={detail}
      error={error}
      hintsByExerciseId={hints}
      loading={loading}
      now={now}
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
        void run(async () => {
          const finished = await repo!.finishWorkout(detail.workout.id);
          onFinished?.(finished);
          return null;
        });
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
      onStart={() => void run(() => repo!.startWorkout(ownerUserId))}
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
          setError('That setting could not be saved on this device.');
        });
      }}
      weightUnit={weightUnit}
    />
  );
}
