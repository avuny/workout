import type {
  ExerciseType,
  WorkoutTemplate,
  WorkoutTemplateDraft,
  WorkoutTemplateDraftSet,
  WorkoutShape,
} from '../types';

/**
 * Pure template logic against the shapes posted on issue #18.
 * Local DB is the source of truth; this module never touches the
 * network, plan names, or another feature's internals. IDs and time
 * are injected so every write uses client-generated UUIDs and tests
 * are deterministic.
 */

export const DEFAULT_REST_SECONDS = 120;

import type { TargetField } from '@avuny/workout-contracts';

export type { TargetField };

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

export function isEmptyTargetSet(set: WorkoutTemplateDraftSet): boolean {
  return ALL_TARGET_FIELDS.every((field) => set[field] === null);
}

/** Trims text, drops all-null target sets, keeps exercise order as given. */
export function normalizeWorkoutTemplateDraft(
  draft: WorkoutTemplateDraft,
): WorkoutTemplateDraft {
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

import type { WorkoutTemplateValidationErrorCode } from '@avuny/workout-contracts';

export type { WorkoutTemplateValidationErrorCode };

export interface WorkoutTemplateValidationError {
  path: string;
  /** Stable code; the editor maps it to localised copy (en/ar). */
  code: WorkoutTemplateValidationErrorCode;
  message: string;
}

function validateTargetSet(
  set: WorkoutTemplateDraftSet,
  exerciseType: ExerciseType | undefined,
  path: string,
  errors: WorkoutTemplateValidationError[],
): void {
  if (
    set.weightKg !== null &&
    !(Number.isFinite(set.weightKg) && set.weightKg >= 0)
  ) {
    errors.push({
      path: `${path}.weightKg`,
      code: 'weight-invalid',
      message: 'Weight must be zero or more.',
    });
  }
  if (set.reps !== null && !(Number.isInteger(set.reps) && set.reps > 0)) {
    errors.push({
      path: `${path}.reps`,
      code: 'reps-invalid',
      message: 'Reps must be a positive whole number.',
    });
  }
  if (
    set.durationSeconds !== null &&
    !(Number.isInteger(set.durationSeconds) && set.durationSeconds >= 0)
  ) {
    errors.push({
      path: `${path}.durationSeconds`,
      code: 'duration-invalid',
      message: 'Duration must be zero or more whole seconds.',
    });
  }
  if (
    set.distanceMeters !== null &&
    !(Number.isFinite(set.distanceMeters) && set.distanceMeters >= 0)
  ) {
    errors.push({
      path: `${path}.distanceMeters`,
      code: 'distance-invalid',
      message: 'Distance must be zero or more.',
    });
  }
  if (exerciseType) {
    const allowed = TARGET_FIELDS[exerciseType];
    for (const field of ALL_TARGET_FIELDS) {
      if (set[field] !== null && !allowed.includes(field)) {
        errors.push({
          path: `${path}.${field}`,
          code: 'target-field-not-used',
          message: `This exercise type does not use ${field}.`,
        });
      }
    }
  }
}

/**
 * Validates a draft. Partial targets are allowed while editing; a
 * template needs a title and at least one exercise to save.
 */
export function validateWorkoutTemplateDraft(
  draft: WorkoutTemplateDraft,
  exerciseTypesById: Readonly<Record<string, ExerciseType>>,
): WorkoutTemplateValidationError[] {
  const normalized = normalizeWorkoutTemplateDraft(draft);
  const errors: WorkoutTemplateValidationError[] = [];
  if (!normalized.title) {
    errors.push({
      path: 'title',
      code: 'title-required',
      message: 'Title is required.',
    });
  }
  if (normalized.exercises.length === 0) {
    errors.push({
      path: 'exercises',
      code: 'exercises-required',
      message: 'Add at least one exercise.',
    });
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
        code: 'rest-invalid',
        message: 'Rest must be a positive whole number of seconds.',
      });
    }
    const exerciseType = exerciseTypesById[exercise.exerciseId];
    if (!exerciseType) {
      errors.push({
        path: `${path}.exerciseId`,
        code: 'unknown-exercise',
        message: 'Unknown exercise.',
      });
    }
    exercise.sets.forEach((set, setIndex) => {
      validateTargetSet(set, exerciseType, `${path}.sets.${setIndex}`, errors);
    });
  });
  return errors;
}

/** Unsaved-changes check for the editor cancel confirmation. */
export function isWorkoutTemplateDraftDirty(
  original: WorkoutTemplateDraft,
  draft: WorkoutTemplateDraft,
): boolean {
  return (
    JSON.stringify(normalizeWorkoutTemplateDraft(original)) !==
    JSON.stringify(normalizeWorkoutTemplateDraft(draft))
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

export function workoutTemplateToDraft(
  template: WorkoutTemplate,
): WorkoutTemplateDraft {
  return {
    title: template.title,
    notes: template.notes,
    exercises: liveExercises(template.exercises)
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

/**
 * Moves one item, returning a new array. Out-of-range and non-integer
 * moves are no-ops: NaN/fractional indices must never reach splice,
 * which would coerce them and silently move the wrong item.
 */
export function moveItem<T>(
  items: readonly T[],
  from: number,
  to: number,
): T[] {
  const next = [...items];
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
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

export interface WorkoutTemplateLimitCheck {
  allowed: boolean;
  limit: number | null;
  count: number;
}

/**
 * `max-templates` entitlement limit, never a plan name. An absent
 * limit (no entitlements supplied) and a null limit (unlimited)
 * do not block creation; a supplied cap blocks only new creation
 * beyond it, so edits after a downgrade stay allowed.
 */
export function canCreateWorkoutTemplate(
  count: number,
  limits: Readonly<Partial<Record<string, number | null>>> | undefined,
): WorkoutTemplateLimitCheck {
  const limit = limits?.['max-templates'];
  if (limit === undefined || limit === null) {
    return { allowed: true, limit: null, count };
  }
  return { allowed: count < limit, limit, count };
}

export interface WorkoutTemplateWriteContext {
  newId: () => string;
  now: string;
  ownerUserId: string | null;
}

/**
 * Builds a persistable template from a validated draft. Editing keeps
 * child identity: a draft exercise/set carrying an existing id reuses
 * that row's id and createdAt, and children dropped from the draft are
 * returned as tombstones (deletedAt stamped) so sync sees the deletion
 * instead of the row vanishing. Copies filter tombstones out.
 */
export function draftToWorkoutTemplate(
  draft: WorkoutTemplateDraft,
  context: WorkoutTemplateWriteContext,
  existing?: WorkoutTemplate,
): WorkoutTemplate {
  if (existing && existing.deletedAt !== null) {
    throw new Error('A deleted template cannot be edited.');
  }
  if (existing?.isExample) {
    throw new Error('Example templates are read-only; copy one to edit it.');
  }
  if (existing && existing.ownerUserId !== context.ownerUserId) {
    throw new Error('A template can only be edited by its owner.');
  }
  const normalized = normalizeWorkoutTemplateDraft(draft);
  // A draft repeating a child id would build two rows with one identity;
  // reject here instead of relying on the repository duplicate check.
  const seenChildIds = new Set<string>();
  for (const exercise of normalized.exercises) {
    for (const id of [exercise.id, ...exercise.sets.map((set) => set.id)]) {
      if (!id) continue;
      if (seenChildIds.has(id)) {
        throw new Error('Duplicate child id in template draft.');
      }
      seenChildIds.add(id);
    }
  }
  const templateId = existing?.id ?? context.newId();
  const priorExercises = new Map(
    liveExercises(existing?.exercises ?? []).map((e) => [e.id, e]),
  );
  const keptExerciseIds = new Set<string>();
  const exercises = normalized.exercises.map((exercise, exerciseIndex) => {
    const prior = exercise.id ? priorExercises.get(exercise.id) : undefined;
    const templateExerciseId = prior?.id ?? context.newId();
    if (prior) keptExerciseIds.add(prior.id);
    const priorSets = new Map(
      liveExercises(prior?.sets ?? []).map((set) => [set.id, set]),
    );
    const keptSetIds = new Set<string>();
    const sets = exercise.sets.map((set, setIndex) => {
      const priorSet = set.id ? priorSets.get(set.id) : undefined;
      if (priorSet) keptSetIds.add(priorSet.id);
      const { id: _draftId, ...values } = set;
      // Phantom-edit guard: an unchanged set keeps its sync timestamp,
      // so re-saving a draft never churns per-record last-write-wins.
      const unchanged =
        priorSet !== undefined &&
        priorSet.position === setIndex &&
        ALL_TARGET_FIELDS.every((field) => priorSet[field] === values[field]);
      return {
        id: priorSet?.id ?? context.newId(),
        templateExerciseId,
        position: setIndex,
        ...values,
        createdAt: priorSet?.createdAt ?? context.now,
        updatedAt: unchanged ? priorSet.updatedAt : context.now,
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
    const exerciseUnchanged =
      prior !== undefined &&
      prior.exerciseId === exercise.exerciseId &&
      prior.position === exerciseIndex &&
      prior.restSeconds === exercise.restSeconds &&
      prior.notes === exercise.notes &&
      removedSets.length === 0 &&
      sets.every((set) => priorSets.get(set.id)?.updatedAt === set.updatedAt);
    return {
      id: templateExerciseId,
      templateId,
      exerciseId: exercise.exerciseId,
      position: exerciseIndex,
      restSeconds: exercise.restSeconds,
      notes: exercise.notes,
      createdAt: prior?.createdAt ?? context.now,
      updatedAt: exerciseUnchanged ? prior.updatedAt : context.now,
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
  const templateUnchanged =
    existing !== undefined &&
    existing.title === normalized.title &&
    existing.notes === normalized.notes &&
    removedExercises.length === 0 &&
    exercises.every(
      (exercise) =>
        priorExercises.get(exercise.id)?.updatedAt === exercise.updatedAt,
    );
  return {
    id: templateId,
    ownerUserId: existing?.ownerUserId ?? context.ownerUserId,
    isExample: false,
    title: normalized.title,
    notes: normalized.notes,
    createdAt: existing?.createdAt ?? context.now,
    updatedAt: templateUnchanged ? existing.updatedAt : context.now,
    deletedAt: null,
    exercises: [...exercises, ...removedExercises],
  };
}

/**
 * Start from template: copies into a new active workout with fresh IDs.
 * Target values prefill the workout sets with completedAt null; the
 * template itself is never written by workout edits.
 */
export function workoutTemplateToStartedWorkout(
  template: WorkoutTemplate,
  context: WorkoutTemplateWriteContext,
): WorkoutShape {
  if (template.deletedAt !== null) {
    throw new Error('A deleted template cannot be started.');
  }
  if (!template.isExample && template.ownerUserId !== context.ownerUserId) {
    throw new Error('A template can only be started by its owner.');
  }
  const workoutId = context.newId();
  return {
    id: workoutId,
    ownerUserId: context.ownerUserId,
    title: template.title,
    notes: template.notes,
    status: 'active',
    startedAt: context.now,
    finishedAt: null,
    restEndsAt: null,
    restDurationSeconds: null,
    sourceTemplateId: template.id,
    createdAt: context.now,
    updatedAt: context.now,
    deletedAt: null,
    exercises: liveExercises(template.exercises)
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

function workoutToDraft(
  workout: WorkoutShape,
  title: string,
): WorkoutTemplateDraft {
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

/** Save a finished workout as a new template in one tap. */
export function workoutToWorkoutTemplate(
  workout: WorkoutShape,
  context: WorkoutTemplateWriteContext,
  title: string | undefined,
  /** Catalogue-resolved generated title (#131); never hardcoded here. */
  defaultTitle: string,
): WorkoutTemplate {
  if (workout.status !== 'finished') {
    throw new Error('Only a finished workout can be saved as a template.');
  }
  if (workout.deletedAt !== null) {
    throw new Error('A deleted workout cannot be saved as a template.');
  }
  if (workout.ownerUserId !== context.ownerUserId) {
    throw new Error('A workout can only be saved by its owner.');
  }
  if (liveExercises(workout.exercises).length === 0) {
    throw new Error(
      'A workout needs at least one exercise to become a template.',
    );
  }
  const draft = workoutToDraft(
    workout,
    title?.trim() || workout.title || defaultTitle,
  );
  return draftToWorkoutTemplate(draft, context);
}

/**
 * Optional update-template prompt after finishing, default no.
 * Decline returns the template untouched; accept replaces its
 * exercises, sets and notes with the finished workout's (notes are
 * lossless both ways, confirmed on #18), keeping the template
 * identity, title and creation time.
 */
export function updateWorkoutTemplateFromWorkout(
  template: WorkoutTemplate,
  workout: WorkoutShape,
  accept: boolean,
  context: WorkoutTemplateWriteContext,
): WorkoutTemplate {
  if (!accept) return template;
  if (template.isExample) {
    throw new Error('Example templates are read-only and never updated.');
  }
  if (workout.status !== 'finished') {
    throw new Error('Only a finished workout can update a template.');
  }
  if (template.deletedAt !== null || workout.deletedAt !== null) {
    throw new Error('A deleted template or workout cannot be updated.');
  }
  if (workout.sourceTemplateId !== template.id) {
    throw new Error('Only a workout started from this template can update it.');
  }
  if (
    workout.ownerUserId !== template.ownerUserId ||
    context.ownerUserId !== template.ownerUserId
  ) {
    throw new Error('A template can only be updated by its owner.');
  }
  if (liveExercises(workout.exercises).length === 0) {
    throw new Error(
      'A workout needs at least one exercise to update a template.',
    );
  }
  const draft = workoutToDraft(workout, template.title);
  // Retained exercises keep their row identity; dropped ones tombstone.
  const unmatched = liveExercises(template.exercises).filter(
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
  return draftToWorkoutTemplate(draft, context, template);
}

/**
 * Input for agent-020's atomic
 * `WorkoutRepository.startWorkout(ownerUserId, input)` interface
 * posted on #18, so Slice 6 never writes workout tables directly.
 * Planned values prefill sets; the repository stamps completedAt.
 */
export interface StartWorkoutFromTemplateInput {
  sourceTemplateId: string;
  title: string;
  notes: string | null;
  exercises: {
    exerciseId: string;
    restSeconds: number;
    notes: string | null;
    sets: WorkoutTemplateDraftSet[];
  }[];
}

export function workoutTemplateToStartWorkoutInput(
  template: WorkoutTemplate,
  ownerUserId: string | null,
): StartWorkoutFromTemplateInput {
  if (template.deletedAt !== null) {
    throw new Error('A deleted template cannot be started.');
  }
  // Parity with workoutTemplateToStartedWorkout: examples start for
  // anyone, a user's own template only for its owner.
  if (!template.isExample && template.ownerUserId !== ownerUserId) {
    throw new Error('A template can only be started by its owner.');
  }
  const draft = normalizeWorkoutTemplateDraft(workoutTemplateToDraft(template));
  return {
    sourceTemplateId: template.id,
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
export function listWorkoutTemplates(
  templates: readonly WorkoutTemplate[],
  ownerUserId: string | null,
): WorkoutTemplate[] {
  return templates
    .filter(
      (template) =>
        template.deletedAt === null &&
        (template.isExample || template.ownerUserId === ownerUserId),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export interface WorkoutTemplateSummary {
  id: string;
  title: string;
  isExample: boolean;
  exerciseCount: number;
  setCount: number;
  exerciseNames: string[];
}

/** Stable stored default title (#214): locale applies at render. */
export const DEFAULT_WORKOUT_TEMPLATE_TITLE = 'Workout template';

export function summarizeWorkoutTemplate(
  template: WorkoutTemplate,
  exerciseNamesById: Readonly<Record<string, string>>,
  /** Catalogue-resolved fallback for a missing name (#131). */
  exerciseFallback: string,
  /** Catalogue-resolved render-time default title (#214). */
  defaultTitle: string,
): WorkoutTemplateSummary {
  const exercises = liveExercises(template.exercises).sort(byPosition);
  return {
    id: template.id,
    // A template stored with the stable default (including rows
    // created before #214) renders in the active locale without
    // being rewritten; a user-chosen title is never substituted.
    title:
      template.title === DEFAULT_WORKOUT_TEMPLATE_TITLE
        ? defaultTitle
        : template.title,
    isExample: template.isExample,
    exerciseCount: exercises.length,
    setCount: exercises.reduce(
      (total, exercise) => total + liveExercises(exercise.sets).length,
      0,
    ),
    exerciseNames: exercises.map(
      (exercise) => exerciseNamesById[exercise.exerciseId] ?? exerciseFallback,
    ),
  };
}
