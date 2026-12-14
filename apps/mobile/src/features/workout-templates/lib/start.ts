import type { WorkoutTemplateRepository } from './repository';
import {
  workoutTemplateToStartWorkoutInput,
  type StartWorkoutFromTemplateInput,
} from './template';

/**
 * Start-from-template wiring (spec R3, agent-020 review of PR #22 at
 * `d18c1b07`): Quick start's Start button copies the template into a
 * new active workout through Slice 5's public `startWorkout`
 * surface, naming the template via `sourceTemplateId`. The template
 * row is only read here — edits during the workout can never mutate
 * it. Local DB only; the one-active-workout guard stays Slice 5's.
 */
export interface StartWorkoutPort {
  startWorkout(
    ownerUserId: string | null,
    options: StartWorkoutFromTemplateInput,
  ): Promise<unknown>;
}

export async function startWorkoutFromTemplate(input: {
  templateId: string;
  ownerUserId: string | null;
  templateRepository: WorkoutTemplateRepository;
  workoutRepository: StartWorkoutPort;
}): Promise<unknown> {
  const template = await input.templateRepository.get(
    input.ownerUserId,
    input.templateId,
  );
  if (!template) {
    throw new Error('That template is no longer available on this device.');
  }
  return input.workoutRepository.startWorkout(
    input.ownerUserId,
    workoutTemplateToStartWorkoutInput(template, input.ownerUserId),
  );
}
