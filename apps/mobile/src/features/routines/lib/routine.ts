import type {
  ExerciseType,
  Routine,
  RoutineDraft,
  RoutineDraftSet,
  WorkoutShape,
} from '../types';

/**
 * Pure routine logic against the shapes posted on issue #18.
 * Local DB is the source of truth; this module never touches the
 * network, plan names, or another feature's internals. IDs and time
 * are injected so every write uses client-generated UUIDs and tests
 * are deterministic.
 */

export const DEFAULT_REST_SECONDS = 120;

export type TargetField =
  'weightKg' | 'reps' | 'durationSeconds' | 'distanceMeters';

/** Which target fields each exercise type uses (agent-020's set matrix). */
export const TARGET_FIELDS: Record<ExerciseType, readonly TargetField[]> = {
  'weight-reps': ['weightKg', 'reps'],
  'bodyweight-reps': ['reps'],
  'weighted-bodyweight': ['weightKg', 'reps'],
  'assisted-bodyweight': ['weightKg', 'reps'],
  duration: ['durationSeconds'],
  'duration-weight': ['durationSeconds', 'weightKg'],
  'distance-duration': ['distanceMeters', 'durationSeconds'],
  'weight-distance': ['weightKg', 'distanceMeters'],
};

const ALL_TARGET_FIELDS: readonly TargetField[] = [
  'weightKg',
  'reps',
  'durationSeconds',
  'distanceMeters',
];

export function isEmptyTargetSet(set: RoutineDraftSet): boolean {
  return ALL_TARGET_FIELDS.every((field) => set[field] === null);
}

/** Trims text, drops all-null target sets, keeps exercise order as given. */
export function normalizeRoutineDraft(draft: RoutineDraft): RoutineDraft {
  return {
    title: draft.title.trim(),
    notes: draft.notes?.trim() ? draft.notes.trim() : null,
    exercises: draft.exercises.map((exercise) => ({
      ...(exercise.id ? { id: exercise.id } : {}),
      exerciseId: exercise.exerciseId,
      restSeconds: exercise.restSeconds,
      notes: exercise.notes?.trim() ? exercise.notes.trim() : null,
      sets: exercise.sets
        .filter((set) => !isEmptyTargetSet(set))
        .map((set) => ({ ...set })),
    })),
  };
}

export interface RoutineValidationError {
  path: string;
  message: string;
}

function validateTargetSet(
  set: RoutineDraftSet,
  exerciseType: ExerciseType | undefined,
  path: string,
  errors: RoutineValidationError[],
): void {
  if (
    set.weightKg !== null &&
    !(Number.isFinite(set.weightKg) && set.weightKg >= 0)
  ) {
    errors.push({
      path: `${path}.weightKg`,
      message: 'Weight must be zero or more.',
    });
  }
  if (set.reps !== null && !(Number.isInteger(set.reps) && set.reps > 0)) {
    errors.push({
      path: `${path}.reps`,
      message: 'Reps must be a positive whole number.',
    });
  }
  if (
    set.durationSeconds !== null &&
    !(Number.isInteger(set.durationSeconds) && set.durationSeconds >= 0)
  ) {
    errors.push({
      path: `${path}.durationSeconds`,
      message: 'Duration must be zero or more whole seconds.',
    });
  }
  if (
    set.distanceMeters !== null &&
    !(Number.isFinite(set.distanceMeters) && set.distanceMeters >= 0)
  ) {
    errors.push({
      path: `${path}.distanceMeters`,
      message: 'Distance must be zero or more.',
    });
  }
  if (exerciseType) {
    const allowed = TARGET_FIELDS[exerciseType];
    for (const field of ALL_TARGET_FIELDS) {
      if (set[field] !== null && !allowed.includes(field)) {
        errors.push({
          path: `${path}.${field}`,
          message: `This exercise type does not use ${field}.`,
        });
      }
    }
  }
}

/**
 * Validates a draft. Partial targets are allowed while editing; a
 * routine needs a title and at least one exercise to save.
 */
export function validateRoutineDraft(
  draft: RoutineDraft,
  exerciseTypesById: Readonly<Record<string, ExerciseType>>,
): RoutineValidationError[] {
  const normalized = normalizeRoutineDraft(draft);
  const errors: RoutineValidationError[] = [];
  if (!normalized.title) {
    errors.push({ path: 'title', message: 'Title is required.' });
  }
  if (normalized.exercises.length === 0) {
    errors.push({ path: 'exercises', message: 'Add at least one exercise.' });
  }
  normalized.exercises.forEach((exercise, exerciseIndex) => {
    const path = `exercises.${exerciseIndex}`;
    if (!(
      Number.isFinite(exercise.restSeconds) &&
      Number.isInteger(exercise.restSeconds) &&
      exercise.restSeconds > 0
    )) {
      errors.push({
        path: `${path}.restSeconds`,
        message: 'Rest must be a positive whole number of seconds.',
      });
    }
    const exerciseType = exerciseTypesById[exercise.exerciseId];
    if (!exerciseType) {
      errors.push({ path: `${path}.exerciseId`, message: 'Unknown exercise.' });
    }
    exercise.sets.forEach((set, setIndex) => {
      validateTargetSet(set, exerciseType, `${path}.sets.${setIndex}`, errors);
    });
  });
  return errors;
}

/** Unsaved-changes check for the editor cancel confirmation. */
export function isRoutineDraftDirty(
  original: RoutineDraft,
  draft: RoutineDraft,
): boolean {
  return (
    JSON.stringify(normalizeRoutineDraft(original)) !==
    JSON.stringify(normalizeRoutineDraft(draft))
  );
}

const byPosition = <T extends { position: number }>(a: T, b: T) =>
  a.position - b.position;

/** Live (non-tombstoned) children only: copies never resurrect deletions. */
export function liveExercises<T extends { deletedAt: string | null }>(
  rows: readonly T[],
): T[] {
  return rows.filter((row) => row.deletedAt === null);
}

export function routineToDraft(routine: Routine): RoutineDraft {
  return {
    title: routine.title,
    notes: routine.notes,
    exercises: liveExercises(routine.exercises)
      .sort(byPosition)
      .map((exercise) => ({
        id: exercise.id,
        exerciseId: exercise.exerciseId,
        restSeconds: exercise.restSeconds,
        notes: exercise.notes,
        sets: liveExercises(exercise.sets)
          .sort(byPosition)
          .map((set) => ({
            id: set.id,
            weightKg: set.weightKg,
            reps: set.reps,
            durationSeconds: set.durationSeconds,
            distanceMeters: set.distanceMeters,
          })),
      })),
  };
}

/** Moves one item, returning a new array. Out-of-range moves are no-ops. */
export function moveItem<T>(
  items: readonly T[],
  from: number,
  to: number,
): T[] {
  const next = [...items];
  if (
    from < 0 ||
    from >= next.length ||
    to < 0 ||
    to >= next.length ||
    from === to
  ) {
    return next;
  }
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}

export interface RoutineLimitCheck {
  allowed: boolean;
  limit: number | null;
  count: number;
}

/**
 * `max-routines` entitlement limit, never a plan name. An absent limit
 * does not block creation until Slice 7 supplies plan limits; a
 * supplied limit blocks only new creation beyond it.
 */
export function canCreateRoutine(
  count: number,
  limits: Readonly<Partial<Record<string, number>>> | undefined,
): RoutineLimitCheck {
  const limit = limits?.['max-routines'];
  if (limit === undefined) return { allowed: true, limit: null, count };
  return { allowed: count < limit, limit, count };
}

export interface RoutineWriteContext {
  newId: () => string;
  now: string;
  ownerUserId: string | null;
}

/**
 * Builds a persistable routine from a validated draft. Editing keeps
 * child identity: a draft exercise/set carrying an existing id reuses
 * that row's id and createdAt, and children dropped from the draft are
 * returned as tombstones (deletedAt stamped) so sync sees the deletion
 * instead of the row vanishing. Copies filter tombstones out.
 */
export function draftToRoutine(
  draft: RoutineDraft,
  context: RoutineWriteContext,
  existing?: Routine,
): Routine {
  if (existing && existing.deletedAt !== null) {
    throw new Error('A deleted routine cannot be edited.');
  }
  const normalized = normalizeRoutineDraft(draft);
  const routineId = existing?.id ?? context.newId();
  const priorExercises = new Map(
    liveExercises(existing?.exercises ?? []).map((e) => [e.id, e]),
  );
  const keptExerciseIds = new Set<string>();
  const exercises = normalized.exercises.map((exercise, exerciseIndex) => {
    const prior = exercise.id ? priorExercises.get(exercise.id) : undefined;
    const routineExerciseId = prior?.id ?? context.newId();
    if (prior) keptExerciseIds.add(prior.id);
    const priorSets = new Map(
      liveExercises(prior?.sets ?? []).map((set) => [set.id, set]),
    );
    const keptSetIds = new Set<string>();
    const sets = exercise.sets.map((set, setIndex) => {
      const priorSet = set.id ? priorSets.get(set.id) : undefined;
      if (priorSet) keptSetIds.add(priorSet.id);
      const { id: _draftId, ...values } = set;
      return {
        id: priorSet?.id ?? context.newId(),
        routineExerciseId,
        position: setIndex,
        ...values,
        createdAt: priorSet?.createdAt ?? context.now,
        updatedAt: context.now,
        deletedAt: null,
      };
    });
    const removedSets = [...priorSets.values()]
      .filter((set) => !keptSetIds.has(set.id))
      .map((set) => ({
        ...set,
        updatedAt: context.now,
        deletedAt: context.now,
      }));
    return {
      id: routineExerciseId,
      routineId,
      exerciseId: exercise.exerciseId,
      position: exerciseIndex,
      restSeconds: exercise.restSeconds,
      notes: exercise.notes,
      createdAt: prior?.createdAt ?? context.now,
      updatedAt: context.now,
      deletedAt: null,
      sets: [...sets, ...removedSets],
    };
  });
  const removedExercises = [...priorExercises.values()]
    .filter((exercise) => !keptExerciseIds.has(exercise.id))
    .map((exercise) => ({
      ...exercise,
      updatedAt: context.now,
      deletedAt: context.now,
      sets: exercise.sets.map((set) =>
        set.deletedAt === null
          ? { ...set, updatedAt: context.now, deletedAt: context.now }
          : set,
      ),
    }));
  return {
    id: routineId,
    ownerUserId: existing?.ownerUserId ?? context.ownerUserId,
    title: normalized.title,
    notes: normalized.notes,
    createdAt: existing?.createdAt ?? context.now,
    updatedAt: context.now,
    deletedAt: null,
    exercises: [...exercises, ...removedExercises],
  };
}

/**
 * Start from routine: copies into a new active workout with fresh IDs.
 * Target values prefill the workout sets with completedAt null; the
 * routine itself is never written by workout edits.
 */
export function routineToStartedWorkout(
  routine: Routine,
  context: RoutineWriteContext,
): WorkoutShape {
  if (routine.deletedAt !== null) {
    throw new Error('A deleted routine cannot be started.');
  }
  if (routine.ownerUserId !== context.ownerUserId) {
    throw new Error('A routine can only be started by its owner.');
  }
  const workoutId = context.newId();
  return {
    id: workoutId,
    ownerUserId: context.ownerUserId,
    title: routine.title,
    notes: routine.notes,
    status: 'active',
    startedAt: context.now,
    finishedAt: null,
    restEndsAt: null,
    restDurationSeconds: null,
    sourceRoutineId: routine.id,
    createdAt: context.now,
    updatedAt: context.now,
    deletedAt: null,
    exercises: liveExercises(routine.exercises)
      .sort(byPosition)
      .map((exercise, exerciseIndex) => {
        const workoutExerciseId = context.newId();
        return {
          id: workoutExerciseId,
          workoutId,
          exerciseId: exercise.exerciseId,
          position: exerciseIndex,
          restSeconds: exercise.restSeconds,
          notes: exercise.notes,
          createdAt: context.now,
          updatedAt: context.now,
          deletedAt: null,
          sets: liveExercises(exercise.sets)
            .filter((set) => !isEmptyTargetSet(set))
            .sort(byPosition)
            .map((set, setIndex) => ({
              id: context.newId(),
              workoutExerciseId,
              position: setIndex,
              weightKg: set.weightKg,
              reps: set.reps,
              durationSeconds: set.durationSeconds,
              distanceMeters: set.distanceMeters,
              completedAt: null,
              createdAt: context.now,
              updatedAt: context.now,
              deletedAt: null,
            })),
        };
      }),
  };
}

function workoutToDraft(workout: WorkoutShape, title: string): RoutineDraft {
  return {
    title,
    notes: workout.notes,
    exercises: liveExercises(workout.exercises)
      .sort(byPosition)
      .map((exercise) => ({
        exerciseId: exercise.exerciseId,
        restSeconds: exercise.restSeconds,
        notes: exercise.notes,
        // Performed values only: incomplete sets never become targets.
        sets: liveExercises(exercise.sets)
          .filter((set) => set.completedAt !== null)
          .sort(byPosition)
          .map((set) => ({
            weightKg: set.weightKg,
            reps: set.reps,
            durationSeconds: set.durationSeconds,
            distanceMeters: set.distanceMeters,
          })),
      })),
  };
}

/** Save a finished workout as a new routine in one tap. */
export function workoutToRoutine(
  workout: WorkoutShape,
  context: RoutineWriteContext,
  title?: string,
): Routine {
  if (workout.status !== 'finished') {
    throw new Error('Only a finished workout can be saved as a routine.');
  }
  if (workout.deletedAt !== null) {
    throw new Error('A deleted workout cannot be saved as a routine.');
  }
  if (workout.ownerUserId !== context.ownerUserId) {
    throw new Error('A workout can only be saved by its owner.');
  }
  const draft = workoutToDraft(
    workout,
    title?.trim() || workout.title || 'Routine',
  );
  return draftToRoutine(draft, context);
}

/**
 * Optional update-routine prompt after finishing, default no.
 * Decline returns the routine untouched; accept replaces its
 * exercises, sets and notes with the finished workout's (notes are
 * lossless both ways, confirmed on #18), keeping the routine
 * identity, title and creation time.
 */
export function updateRoutineFromWorkout(
  routine: Routine,
  workout: WorkoutShape,
  accept: boolean,
  context: RoutineWriteContext,
): Routine {
  if (!accept) return routine;
  if (workout.status !== 'finished') {
    throw new Error('Only a finished workout can update a routine.');
  }
  if (routine.deletedAt !== null || workout.deletedAt !== null) {
    throw new Error('A deleted routine or workout cannot be updated.');
  }
  if (workout.sourceRoutineId !== routine.id) {
    throw new Error('Only a workout started from this routine can update it.');
  }
  if (
    workout.ownerUserId !== routine.ownerUserId ||
    context.ownerUserId !== routine.ownerUserId
  ) {
    throw new Error('A routine can only be updated by its owner.');
  }
  const draft = workoutToDraft(workout, routine.title);
  // Retained exercises keep their row identity; dropped ones tombstone.
  const unmatched = liveExercises(routine.exercises).filter(
    (exercise) => exercise.deletedAt === null,
  );
  for (const exercise of draft.exercises) {
    const index = unmatched.findIndex(
      (prior) => prior.exerciseId === exercise.exerciseId,
    );
    if (index < 0) continue;
    const prior = unmatched.splice(index, 1)[0];
    exercise.id = prior?.id;
    // Sets keep identity by position too, so an accepted update is an
    // in-place edit for sync, not a delete+create per set.
    const priorSets = liveExercises(prior?.sets ?? []).sort(byPosition);
    exercise.sets.forEach((set, setIndex) => {
      const priorSet = priorSets[setIndex];
      if (priorSet) set.id = priorSet.id;
    });
  }
  return draftToRoutine(draft, context, routine);
}

/**
 * Input for agent-020's atomic
 * `WorkoutRepository.startWorkout(ownerUserId, input)` interface
 * posted on #18, so Slice 6 never writes workout tables directly.
 * Planned values prefill sets; the repository stamps completedAt.
 */
export interface StartWorkoutFromRoutineInput {
  sourceRoutineId: string;
  title: string;
  notes: string | null;
  exercises: {
    exerciseId: string;
    restSeconds: number;
    notes: string | null;
    sets: RoutineDraftSet[];
  }[];
}

export function routineToStartWorkoutInput(
  routine: Routine,
): StartWorkoutFromRoutineInput {
  if (routine.deletedAt !== null) {
    throw new Error('A deleted routine cannot be started.');
  }
  const draft = normalizeRoutineDraft(routineToDraft(routine));
  return {
    sourceRoutineId: routine.id,
    title: draft.title,
    notes: draft.notes,
    exercises: draft.exercises.map((exercise) => ({
      exerciseId: exercise.exerciseId,
      restSeconds: exercise.restSeconds,
      notes: exercise.notes,
      sets: exercise.sets.map((set) => ({
        weightKg: set.weightKg,
        reps: set.reps,
        durationSeconds: set.durationSeconds,
        distanceMeters: set.distanceMeters,
      })),
    })),
  };
}

/** List semantics: tombstones excluded, newest edited first. */
export function listRoutines(
  routines: readonly Routine[],
  ownerUserId: string | null,
): Routine[] {
  return routines
    .filter(
      (routine) =>
        routine.deletedAt === null && routine.ownerUserId === ownerUserId,
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export interface RoutineSummary {
  id: string;
  title: string;
  exerciseCount: number;
  setCount: number;
  exerciseNames: string[];
}

export function summarizeRoutine(
  routine: Routine,
  exerciseNamesById: Readonly<Record<string, string>>,
): RoutineSummary {
  const exercises = liveExercises(routine.exercises).sort(byPosition);
  return {
    id: routine.id,
    title: routine.title,
    exerciseCount: exercises.length,
    setCount: exercises.reduce(
      (total, exercise) => total + liveExercises(exercise.sets).length,
      0,
    ),
    exerciseNames: exercises.map(
      (exercise) => exerciseNamesById[exercise.exerciseId] ?? 'Exercise',
    ),
  };
}
