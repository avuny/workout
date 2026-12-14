import type { WorkoutDetail } from '../../workouts';
import type { WorkoutShape, WorkoutTemplate } from '../types';
import { shouldPromptUpdateWorkoutTemplate } from './update-prompt';

/**
 * Finish-flow wiring (spec R2/R4, agent-020 review of PR #22 at
 * `d18c1b07`): after Slice 5 finishes a workout, the route mounts
 * exactly one template prompt — update-template (default no) when the
 * workout came from the owner's own template and performed values
 * differ, otherwise save-as-template. Example-started workouts take
 * the save-as path, creating a new My Template (R4). Local DB only.
 */
export function workoutDetailToShape(detail: WorkoutDetail): WorkoutShape {
  return {
    ...detail.workout,
    exercises: detail.exercises.map(({ workoutExercise, sets }) => ({
      ...workoutExercise,
      sets: sets.map((set) => ({ ...set })),
    })),
  };
}

export type FinishFlowPrompt =
  | { kind: 'update-template'; template: WorkoutTemplate }
  | { kind: 'save-as-template' }
  | { kind: 'none' };

export function finishFlowPrompt(
  workout: WorkoutShape,
  sourceTemplate: WorkoutTemplate | null,
): FinishFlowPrompt {
  if (workout.status !== 'finished' || workout.deletedAt !== null) {
    return { kind: 'none' };
  }
  if (
    sourceTemplate &&
    shouldPromptUpdateWorkoutTemplate(sourceTemplate, workout)
  ) {
    return { kind: 'update-template', template: sourceTemplate };
  }
  // A workout already saved from / matching its own template still
  // offers save-as only when it did not come from that template;
  // example-started workouts offer it too (new My Template, R4).
  if (sourceTemplate && !sourceTemplate.isExample) return { kind: 'none' };
  return workout.exercises.some((exercise) => exercise.deletedAt === null)
    ? { kind: 'save-as-template' }
    : { kind: 'none' };
}
