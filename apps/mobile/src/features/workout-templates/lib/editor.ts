import type {
  ExerciseType,
  WorkoutTemplate,
  WorkoutTemplateDraft,
} from '../types';
import type { WorkoutTemplateRepository } from './repository';
import {
  canCreateWorkoutTemplate,
  draftToWorkoutTemplate,
  isWorkoutTemplateDraftDirty,
  validateWorkoutTemplateDraft,
} from './template';

/**
 * Editor container logic (spec R1): validate, enforce the
 * `max-templates` entitlement on new templates only, and persist to
 * the local repository. Example templates are read-only (R4) and are
 * refused here as well as in the repository, so the editor can show
 * the reason instead of failing on save. Local DB only, no network.
 */
export type SaveWorkoutTemplateDraftResult =
  { ok: true; template: WorkoutTemplate } | { ok: false; errors: string[] };

export async function saveWorkoutTemplateDraft(input: {
  draft: WorkoutTemplateDraft;
  existing?: WorkoutTemplate;
  repository: WorkoutTemplateRepository;
  ownerUserId: string | null;
  exerciseTypesById: Readonly<Record<string, ExerciseType>>;
  limits?: Readonly<Partial<Record<string, number>>>;
  newId: () => string;
  now: string;
}): Promise<SaveWorkoutTemplateDraftResult> {
  if (input.existing?.isExample) {
    return { ok: false, errors: ['Example templates are read-only.'] };
  }
  const errors = validateWorkoutTemplateDraft(
    input.draft,
    input.exerciseTypesById,
  );
  if (errors.length > 0) {
    return { ok: false, errors: errors.map((error) => error.message) };
  }
  if (!input.existing) {
    const count = await input.repository.count(input.ownerUserId);
    if (!canCreateWorkoutTemplate(count, input.limits).allowed) {
      return { ok: false, errors: ['Template limit reached.'] };
    }
  }
  const template = draftToWorkoutTemplate(
    input.draft,
    { newId: input.newId, now: input.now, ownerUserId: input.ownerUserId },
    input.existing,
  );
  return { ok: true, template: await input.repository.save(template) };
}

/** Unsaved-changes confirm on cancel (R1): close only when clean. */
export function cancelWorkoutTemplateEditor(
  original: WorkoutTemplateDraft,
  draft: WorkoutTemplateDraft,
): 'close' | 'confirm-discard' {
  return isWorkoutTemplateDraftDirty(original, draft)
    ? 'confirm-discard'
    : 'close';
}
