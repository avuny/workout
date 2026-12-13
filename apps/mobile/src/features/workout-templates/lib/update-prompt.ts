import type {
  WorkoutShape,
  WorkoutTemplate,
  WorkoutTemplateDraft,
} from '../types';
import type { WorkoutTemplateRepository } from './repository';
import {
  liveExercises,
  normalizeWorkoutTemplateDraft,
  updateWorkoutTemplateFromWorkout,
  workoutTemplateToDraft,
} from './template';

/**
 * Update-template prompt after finishing (spec R4): optional, default
 * no. Prompt only when accepting would actually change the template —
 * a finished workout that matches its template, an example template
 * (read-only, R4), another owner's workout, or a workout not started
 * from this template never prompts. Declining (the default) writes
 * nothing; accepting persists through the local repository only.
 * Local DB is the source of truth; sync is background.
 */

function stripChildIds(draft: WorkoutTemplateDraft): WorkoutTemplateDraft {
  return {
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

/** Performed values only, mirroring what an accepted update would save. */
function performedDraft(
  template: WorkoutTemplate,
  workout: WorkoutShape,
): WorkoutTemplateDraft {
  return {
    title: template.title,
    notes: workout.notes,
    exercises: liveExercises(workout.exercises)
      .sort((a, b) => a.position - b.position)
      .map((exercise) => ({
        exerciseId: exercise.exerciseId,
        restSeconds: exercise.restSeconds,
        notes: exercise.notes,
        sets: liveExercises(exercise.sets)
          .filter((set) => set.completedAt !== null)
          .sort((a, b) => a.position - b.position)
          .map((set) => ({
            weightKg: set.weightKg,
            reps: set.reps,
            durationSeconds: set.durationSeconds,
            distanceMeters: set.distanceMeters,
          })),
      })),
  };
}

export function shouldPromptUpdateWorkoutTemplate(
  template: WorkoutTemplate,
  workout: WorkoutShape,
): boolean {
  if (
    template.isExample ||
    template.deletedAt !== null ||
    workout.deletedAt !== null ||
    workout.status !== 'finished' ||
    workout.sourceTemplateId !== template.id ||
    workout.ownerUserId !== template.ownerUserId ||
    // Accepting must never empty the template (exercises-required):
    // a workout with every exercise removed does not prompt.
    liveExercises(workout.exercises).length === 0
  ) {
    return false;
  }
  const before = JSON.stringify(
    normalizeWorkoutTemplateDraft(
      stripChildIds(workoutTemplateToDraft(template)),
    ),
  );
  const after = JSON.stringify(
    normalizeWorkoutTemplateDraft(performedDraft(template, workout)),
  );
  return before !== after;
}

export type UpdateWorkoutTemplatePromptOutcome =
  'not-eligible' | 'declined' | 'updated';

export async function resolveUpdateWorkoutTemplatePrompt(input: {
  template: WorkoutTemplate;
  workout: WorkoutShape;
  /** Default no (spec R4/D1): omitted means decline, no write. */
  accept?: boolean;
  repository: WorkoutTemplateRepository;
  ownerUserId: string | null;
  newId: () => string;
  now: string;
}): Promise<{
  outcome: UpdateWorkoutTemplatePromptOutcome;
  template: WorkoutTemplate;
}> {
  if (
    input.ownerUserId !== input.template.ownerUserId ||
    !shouldPromptUpdateWorkoutTemplate(input.template, input.workout)
  ) {
    return { outcome: 'not-eligible', template: input.template };
  }
  if (!input.accept) {
    return { outcome: 'declined', template: input.template };
  }
  const updated = updateWorkoutTemplateFromWorkout(
    input.template,
    input.workout,
    true,
    {
      newId: input.newId,
      now: input.now,
      ownerUserId: input.ownerUserId,
    },
  );
  const saved = await input.repository.save(updated);
  return { outcome: 'updated', template: saved };
}
