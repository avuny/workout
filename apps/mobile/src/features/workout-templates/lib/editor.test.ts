import { describe, expect, it } from 'vitest';
import type { WorkoutTemplate, WorkoutTemplateDraft } from '../types';
import {
  cancelWorkoutTemplateEditor,
  saveWorkoutTemplateDraft,
} from './editor';
import { createInMemoryWorkoutTemplateRepository } from './repository';
import { draftToWorkoutTemplate } from './template';

const SQUAT = '11111111-1111-4111-8111-111111111111';
const NOW = '2026-12-13T14:00:00.000Z';

function draft(title = 'Leg day'): WorkoutTemplateDraft {
  return {
    title,
    notes: null,
    exercises: [
      {
        exerciseId: SQUAT,
        restSeconds: 180,
        notes: null,
        sets: [
          {
            weightKg: 100,
            reps: 5,
            durationSeconds: null,
            distanceMeters: null,
          },
        ],
      },
    ],
  };
}

function ids() {
  let next = 0;
  return () => `00000000-0000-4000-8000-${String(++next).padStart(12, '0')}`;
}

function existing(isExample = false): WorkoutTemplate {
  const template = draftToWorkoutTemplate(draft(), {
    newId: ids(),
    now: NOW,
    ownerUserId: 'user-a',
  });
  return { ...template, isExample };
}

const base = {
  ownerUserId: 'user-a',
  exerciseTypesById: { [SQUAT]: 'weight-reps' as const },
  now: NOW,
};

describe('workout template editor save/cancel', () => {
  it('saves a valid new draft to the local repository', async () => {
    const repository = createInMemoryWorkoutTemplateRepository();
    const result = await saveWorkoutTemplateDraft({
      ...base,
      draft: draft(),
      repository,
      newId: ids(),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.template.title).toBe('Leg day');
      await expect(repository.count('user-a')).resolves.toBe(1);
    }
  });

  it('returns validation errors and writes nothing', async () => {
    const repository = createInMemoryWorkoutTemplateRepository();
    const result = await saveWorkoutTemplateDraft({
      ...base,
      draft: draft('  '),
      repository,
      newId: ids(),
    });
    expect(result).toEqual({ ok: false, errors: ['title-required'] });
    await expect(repository.count('user-a')).resolves.toBe(0);
  });

  it('blocks a new template at the max-templates limit, not an edit', async () => {
    const mine = existing();
    const repository = createInMemoryWorkoutTemplateRepository([mine]);
    const limits = { 'max-templates': 1 };
    await expect(
      saveWorkoutTemplateDraft({
        ...base,
        draft: draft('Second'),
        repository,
        limits,
        newId: ids(),
      }),
    ).resolves.toEqual({ ok: false, errors: ['template-limit'] });
    const edit = await saveWorkoutTemplateDraft({
      ...base,
      draft: draft('Renamed'),
      existing: mine,
      repository,
      limits,
      newId: ids(),
    });
    expect(edit.ok).toBe(true);
    if (edit.ok) expect(edit.template.id).toBe(mine.id);
  });

  it('refuses to edit an example template', async () => {
    const example = existing(true);
    const repository = createInMemoryWorkoutTemplateRepository([example]);
    await expect(
      saveWorkoutTemplateDraft({
        ...base,
        draft: draft('Hijack'),
        existing: example,
        repository,
        newId: ids(),
      }),
    ).resolves.toEqual({
      ok: false,
      errors: ['example-read-only'],
    });
  });

  it('returns a specific error for another owner or a deleted template', async () => {
    const mine = existing();
    const repository = createInMemoryWorkoutTemplateRepository([mine]);
    await expect(
      saveWorkoutTemplateDraft({
        ...base,
        ownerUserId: 'user-b',
        draft: draft('Hijack'),
        existing: mine,
        repository,
        newId: ids(),
      }),
    ).resolves.toEqual({ ok: false, errors: ['owner-mismatch'] });
    await expect(
      saveWorkoutTemplateDraft({
        ...base,
        draft: draft('Revive'),
        existing: { ...mine, deletedAt: NOW },
        repository,
        newId: ids(),
      }),
    ).resolves.toEqual({ ok: false, errors: ['template-deleted'] });
    await expect(repository.count('user-a')).resolves.toBe(1);
  });

  it('cancel closes when clean and confirms when dirty', () => {
    expect(cancelWorkoutTemplateEditor(draft(), draft())).toBe('close');
    expect(cancelWorkoutTemplateEditor(draft(), draft('Changed'))).toBe(
      'confirm-discard',
    );
  });
});
