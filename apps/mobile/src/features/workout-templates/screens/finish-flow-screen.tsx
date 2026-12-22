import { useEffect, useRef, useState } from 'react';
import { loadLocalSession } from '../../auth';
import {
  defaultEntitlements,
  loadEffectiveEntitlements,
} from '../../../entitlements';
import type { WorkoutDetail } from '../../workouts';
import WorkoutTemplateSaveAsTemplateView from '../../../../components/avuny/workout-templates/save-as-template-view';
import WorkoutTemplateUpdatePromptView from '../../../../components/avuny/workout-templates/update-template-prompt-view';
import {
  finishFlowPrompt,
  workoutDetailToShape,
  type FinishFlowPrompt,
} from '../lib/finish-flow';
import { getLocalWorkoutTemplateRepository } from '../lib/local-repository';
import { resolveWorkoutTemplateOwner } from '../lib/owner';
import type { WorkoutTemplateRepository } from '../lib/repository';
import {
  createSaveWorkoutAsTemplateAction,
  type SaveWorkoutAsTemplateErrorCode,
} from '../lib/save-as-template';
import { resolveUpdateWorkoutTemplatePrompt } from '../lib/update-prompt';
import { templatesCopy } from '../../../i18n/screen-copy';
import { createTranslator } from '../../../i18n/translate';

function newLocalId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * Finish-flow container (spec R2/R4): mounted by the Workout tab
 * route from `WorkoutScreen`'s `onFinished` callback. Offers the
 * update-template prompt (default no) for a changed workout started
 * from the owner's own template, else save-as-template (including
 * example-started workouts, which save as a new My Template).
 * Persists locally only; `onDone` lets the route refresh Quick start.
 */
export default function WorkoutTemplateFinishFlowScreen(props: {
  detail: WorkoutDetail;
  repository?: WorkoutTemplateRepository;
  ownerUserId?: string | null;
  limits?: Readonly<Partial<Record<string, number | null>>>;
  locale?: 'en' | 'ar';
  onDone: () => void;
}) {
  const copy = templatesCopy(createTranslator(props.locale ?? 'en'));
  const [prompt, setPrompt] = useState<FinishFlowPrompt | null>(null);
  const [saveError, setSaveError] =
    useState<SaveWorkoutAsTemplateErrorCode | null>(null);
  const saveAction = useRef(createSaveWorkoutAsTemplateAction()).current;
  const workout = workoutDetailToShape(props.detail);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ownerUserId = await resolveWorkoutTemplateOwner(
        props.ownerUserId,
        loadLocalSession,
      );
      const repository =
        props.repository ?? (await getLocalWorkoutTemplateRepository());
      const source = workout.sourceTemplateId
        ? await repository.get(ownerUserId, workout.sourceTemplateId)
        : null;
      if (!cancelled) setPrompt(finishFlowPrompt(workout, source));
    })().catch(() => {
      if (!cancelled) setPrompt({ kind: 'none' });
    });
    return () => {
      cancelled = true;
    };
    // The finished detail is fixed for this mount; the route remounts
    // per finish.
  }, []);

  if (!prompt || prompt.kind === 'none') return null;

  async function withRepository<T>(
    run: (
      repository: WorkoutTemplateRepository,
      ownerUserId: string | null,
    ) => Promise<T>,
  ): Promise<T> {
    const ownerUserId = await resolveWorkoutTemplateOwner(
      props.ownerUserId,
      loadLocalSession,
    );
    const repository =
      props.repository ?? (await getLocalWorkoutTemplateRepository());
    return run(repository, ownerUserId);
  }

  if (prompt.kind === 'update-template') {
    const template = prompt.template;
    const resolve = (accept: boolean) =>
      void withRepository((repository, ownerUserId) =>
        resolveUpdateWorkoutTemplatePrompt({
          template,
          workout,
          accept,
          repository,
          ownerUserId,
          newId: newLocalId,
          now: new Date().toISOString(),
        }),
      )
        .catch(() => undefined)
        .finally(props.onDone);
    return (
      <WorkoutTemplateUpdatePromptView
        copy={copy.updatePrompt}
        onAccept={() => resolve(true)}
        onDecline={() => resolve(false)}
        templateTitle={template.title}
      />
    );
  }

  return (
    <WorkoutTemplateSaveAsTemplateView
      copy={copy.saveAsTemplate}
      error={saveError ?? undefined}
      onDismiss={props.onDone}
      onSave={() =>
        void withRepository(async (repository, ownerUserId) =>
          saveAction({
            workout,
            repository,
            ownerUserId,
            defaultTitle: copy.saveAsTemplate.defaultTitle,
            // Slice 7 (#15): save-as-template is new creation, so
            // it gates on the cached entitlements (default path).
            limits:
              props.limits ??
              (props.repository
                ? undefined
                : await loadEffectiveEntitlements(ownerUserId)
                    .catch(() => defaultEntitlements(new Date()))
                    .then((entitlements) => entitlements.limits)),
            newId: newLocalId,
            now: new Date().toISOString(),
          }),
        )
          .then((result) => {
            if (result.ok) props.onDone();
            else setSaveError(result.errors[0] ?? 'exercises-required');
          })
          .catch(() => setSaveError('exercises-required'))
      }
    />
  );
}
