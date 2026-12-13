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
export type SaveWorkoutAsTemplateErrorCode =
  | 'workout-not-finished'
  | 'workout-deleted'
  | 'owner-mismatch'
  | 'exercises-required'
  | 'template-limit';

export type SaveWorkoutAsTemplateResult =
  | { ok: true; template: WorkoutTemplate }
  | { ok: false; errors: SaveWorkoutAsTemplateErrorCode[] };

export async function saveWorkoutAsTemplate(input: {
  workout: WorkoutShape;
  repository: WorkoutTemplateRepository;
  ownerUserId: string | null;
  limits?: Readonly<Partial<Record<string, number>>>;
  title?: string;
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
  );
  return { ok: true, template: await input.repository.save(template) };
}
