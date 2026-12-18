import type { WorkoutShape, WorkoutTemplate } from '../types';
import type { WorkoutTemplateRepository } from './repository';
import {
  canCreateWorkoutTemplate,
  liveExercises,
  workoutToWorkoutTemplate,
} from './template';

/**
 * Save a finished workout as a template in one tap (spec R2): coded
 * refusals instead of throws so the finish flow can show localised
 * copy, `max-templates` checked through entitlements before any
 * write, and the result is always a new My Template — saving from an
 * example-started workout never edits the example (R4). Local DB
 * only, no network.
 */
import type { SaveWorkoutAsTemplateErrorCode } from '@avuny/workout-contracts';

export type { SaveWorkoutAsTemplateErrorCode };

export type SaveWorkoutAsTemplateResult =
  | { ok: true; template: WorkoutTemplate }
  | { ok: false; errors: SaveWorkoutAsTemplateErrorCode[] };

export async function saveWorkoutAsTemplate(input: {
  workout: WorkoutShape;
  repository: WorkoutTemplateRepository;
  ownerUserId: string | null;
  limits?: Readonly<Partial<Record<string, number | null>>>;
  title?: string;
  /** Catalogue-resolved generated title (#131). */
  defaultTitle: string;
  newId: () => string;
  now: string;
}): Promise<SaveWorkoutAsTemplateResult> {
  const { workout } = input;
  if (workout.status !== 'finished') {
    return { ok: false, errors: ['workout-not-finished'] };
  }
  if (workout.deletedAt !== null) {
    return { ok: false, errors: ['workout-deleted'] };
  }
  if (workout.ownerUserId !== input.ownerUserId) {
    return { ok: false, errors: ['owner-mismatch'] };
  }
  if (liveExercises(workout.exercises).length === 0) {
    return { ok: false, errors: ['exercises-required'] };
  }
  const count = await input.repository.count(input.ownerUserId);
  if (!canCreateWorkoutTemplate(count, input.limits).allowed) {
    return { ok: false, errors: ['template-limit'] };
  }
  const template = workoutToWorkoutTemplate(
    workout,
    { newId: input.newId, now: input.now, ownerUserId: input.ownerUserId },
    input.title,
    input.defaultTitle,
  );
  return { ok: true, template: await input.repository.save(template) };
}

/**
 * Single-flight wrapper for the finish-flow mount (agent-020 note on
 * PR #22 at `8369429`): a double tap while a save is in flight joins
 * the same save instead of creating a duplicate template (the
 * count-then-save check is not atomic across concurrent calls).
 * After the save settles, a later intentional save runs normally.
 */
export function createSaveWorkoutAsTemplateAction(): (
  input: Parameters<typeof saveWorkoutAsTemplate>[0],
) => Promise<SaveWorkoutAsTemplateResult> {
  let inFlight: Promise<SaveWorkoutAsTemplateResult> | null = null;
  return (input) => {
    inFlight ??= saveWorkoutAsTemplate(input).finally(() => {
      inFlight = null;
    });
    return inFlight;
  };
}
