import type {
  Exercise,
  SetMeasurements,
  WeightUnit,
  WorkoutDetail,
} from '../types';
import { DEFAULT_REST_SECONDS } from './timing';

/**
 * Exercise rows for the picker. The container reads through this
 * interface only, so Slice 3's exercises module public surface can
 * supply it once integrated without touching workout screens.
 * Picker rows exclude tombstones and include catalog exercises plus
 * the owner's own custom exercises. Another account's custom rows on
 * a shared device are never returned: the owner is an explicit
 * parameter, not ambient state, so Slice 3's public surface can
 * filter `isCustom` rows by it.
 */
export interface ExercisePickerSource {
  listPickerExercises(ownerUserId: string | null): Promise<Exercise[]>;
}

/** One exercise, with its planned sets, in a template-started workout. */
export interface StartWorkoutExercise {
  exerciseId: string;
  restSeconds?: number;
  notes?: string | null;
  sets?: readonly Partial<SetMeasurements>[];
}

export interface StartWorkoutOptions {
  sourceTemplateId?: string | null;
  title?: string | null;
  notes?: string | null;
  /**
   * Exercises copied from a template, created atomically with the
   * workout in one local transaction. Planned set values prefill the
   * workout set measurement fields with `completedAt: null`.
   */
  exercises?: readonly StartWorkoutExercise[];
}

/**
 * Local workout data access. Every method writes locally and returns
 * the full detail so screens render from persisted state, never from
 * optimistic copies. The SQLite implementation lands with the mobile
 * DB migration version allocated on issue #18; screens and logic read
 * through this interface only, so that swap touches no screen code.
 *
 * Invariants every implementation keeps:
 * - one active workout at a time per owner (guest-local included),
 *   restored after relaunch; reads that list workouts are
 *   owner-scoped, so another account's rows never surface;
 * - every change persists immediately, with parent `updated_at` bumps;
 * - deletes and discards are tombstones, never hard deletes, and the
 *   tombstone hierarchy holds at row level: removing an entry
 *   tombstones its sets, discarding/deleting a workout tombstones
 *   every entry and set, so per-record sync never sees a live child
 *   under a deleted parent (same invariant agent-021 enforces at the
 *   templates `save` boundary, PR #22); children tombstoned earlier
 *   keep both timestamps when a cascade reaches them;
 * - elapsed and rest time derive from persisted timestamps; the
 *   running rest belongs to the most recently completed set, so
 *   uncompleting/removing that set (or removing its exercise) clears
 *   it and clearing an earlier set keeps it; completion timestamps
 *   are strictly increasing within a workout (a same-millisecond or
 *   backwards-clock completion is stamped 1ms after the latest live
 *   completion), so that ownership is never ambiguous;
 * - status guards are explicit: structural edits (add/remove/move
 *   exercise, add/remove set), complete/uncomplete, skip-rest, finish
 *   and discard are active-only; history edit on a finished workout
 *   is measurement updates, rename and delete only, and
 *   `deleteHistoryWorkout` refuses an active workout so it cannot
 *   bypass the discard confirmation;
 * - rest durations are validated at this boundary: a supplied
 *   `restSeconds` must be a finite positive integer (same rule
 *   agent-021 enforces for template rest, PR #22), so a NaN or
 *   negative rest can never reach `rest_ends_at` derivation;
 * - complete/uncomplete are idempotent: re-completing a completed
 *   set keeps its original `completedAt` and the running rest (a
 *   stale double-tap must not steal rest ownership or restart the
 *   timer), and uncompleting an incomplete set changes nothing;
 *   likewise skip-rest with no rest running, renaming to the
 *   current title, re-saving identical set measurements and moving
 *   an exercise to its current position are no-ops, and renumbering
 *   after a removal/move stamps only rows whose position changed,
 *   so `updated_at` only moves on a real change (per-record sync
 *   never sees phantom edits);
 * - title/notes text is normalised at this boundary (same rule
 *   agent-021 applies to template drafts, PR #22): trimmed, with
 *   blank stored as null, so a whitespace title never defeats the
 *   derived History title, a padded rename is a no-op, and
 *   template start / save-as-template copy text losslessly;
 * - reorder targets are validated at this boundary: a non-finite or
 *   non-integer `toIndex` is refused (`position-invalid`) rather than
 *   silently reordering; out-of-range integers clamp to the ends;
 * - set measurements are validated at this boundary against the
 *   exercise type's field matrix: values outside the matrix or
 *   invalid values are refused, and a completed set can never be
 *   edited into an incomplete or invalid state;
 * - detail joins always find their exercise row (tombstoned rows
 *   included): the SQLite foreign key makes a missing row
 *   unreachable once the allocated migration lands.
 */
export interface WorkoutRepository {
  getActiveWorkout(ownerUserId: string | null): Promise<WorkoutDetail | null>;
  startWorkout(
    ownerUserId: string | null,
    options?: StartWorkoutOptions,
  ): Promise<WorkoutDetail>;
  getWorkout(workoutId: string): Promise<WorkoutDetail | null>;
  listHistory(ownerUserId: string | null): Promise<WorkoutDetail[]>;
  addExercise(
    workoutId: string,
    exerciseId: string,
    options?: { restSeconds?: number; notes?: string | null },
  ): Promise<WorkoutDetail>;
  removeExercise(
    workoutId: string,
    workoutExerciseId: string,
  ): Promise<WorkoutDetail>;
  moveExercise(
    workoutId: string,
    workoutExerciseId: string,
    toIndex: number,
  ): Promise<WorkoutDetail>;
  addSet(
    workoutId: string,
    workoutExerciseId: string,
    measurements?: Partial<SetMeasurements>,
  ): Promise<WorkoutDetail>;
  updateSet(
    workoutId: string,
    setId: string,
    measurements: Partial<SetMeasurements>,
  ): Promise<WorkoutDetail>;
  removeSet(workoutId: string, setId: string): Promise<WorkoutDetail>;
  completeSet(workoutId: string, setId: string): Promise<WorkoutDetail>;
  uncompleteSet(workoutId: string, setId: string): Promise<WorkoutDetail>;
  skipRest(workoutId: string): Promise<WorkoutDetail>;
  finishWorkout(
    workoutId: string,
    title?: string | null,
  ): Promise<WorkoutDetail>;
  discardWorkout(workoutId: string): Promise<void>;
  deleteHistoryWorkout(workoutId: string): Promise<void>;
  renameWorkout(
    workoutId: string,
    title: string | null,
  ): Promise<WorkoutDetail>;
  previousHints(
    ownerUserId: string | null,
    exerciseId: string,
    currentWorkoutId: string,
  ): Promise<SetMeasurements[]>;
  getWeightUnit(): Promise<WeightUnit>;
  setWeightUnit(unit: WeightUnit): Promise<void>;
}

export type WorkoutRepositoryErrorCode =
  | 'active-workout-exists'
  | 'workout-not-found'
  | 'exercise-not-found'
  | 'set-not-found'
  | 'set-incomplete'
  | 'set-invalid'
  | 'rest-invalid'
  | 'position-invalid'
  | 'workout-not-active'
  | 'workout-not-finished';

export class WorkoutRepositoryError extends Error {
  constructor(
    readonly code: WorkoutRepositoryErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'WorkoutRepositoryError';
  }
}

/**
 * Resolves an optional rest duration at the repository boundary:
 * absent means the default, anything supplied must be a finite
 * positive integer number of seconds.
 */
export function resolveRestSeconds(restSeconds: number | undefined): number {
  if (restSeconds === undefined) return DEFAULT_REST_SECONDS;
  if (
    !Number.isFinite(restSeconds) ||
    !Number.isInteger(restSeconds) ||
    restSeconds <= 0
  )
    throw new WorkoutRepositoryError(
      'rest-invalid',
      'Rest duration must be a positive whole number of seconds.',
    );
  return restSeconds;
}

/**
 * Validates a reorder target at the repository boundary: it must be a
 * finite integer index. Out-of-range integers clamp to the ends (see
 * `moveToPosition`); NaN, infinities and fractions are refused rather
 * than silently reordering to an unintended position.
 */
export function assertMoveIndex(toIndex: number): void {
  if (!Number.isFinite(toIndex) || !Number.isInteger(toIndex))
    throw new WorkoutRepositoryError(
      'position-invalid',
      'Move target must be a whole-number position.',
    );
}

/**
 * Completion instant for a newly completed set. Rest ownership is
 * derived from `completed_at` alone (no extra column), so completions
 * within one workout must be strictly ordered: a completion in the
 * same millisecond as — or, after a backwards clock jump, before —
 * the latest live completion is stamped 1ms after it instead of
 * tying with it, which would let clearing the earlier set kill the
 * later set's running rest.
 */
export function nextCompletionTime(
  now: Date,
  latestCompletedAt: string | null,
): Date {
  if (latestCompletedAt === null) return now;
  const latest = Date.parse(latestCompletedAt);
  return now.getTime() > latest ? now : new Date(latest + 1);
}

/**
 * Normalises optional title/notes text at the repository boundary:
 * trimmed, blank means absent (null). Mirrors agent-021's template
 * draft normalisation so text copied between a template and a
 * workout compares equal instead of differing by padding.
 */
export function normalizeWorkoutText(
  text: string | null | undefined,
): string | null {
  const trimmed = text?.trim();
  return trimmed ? trimmed : null;
}
