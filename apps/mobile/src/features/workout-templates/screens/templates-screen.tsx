import { useEffect, useRef, useState } from 'react';
import WorkoutTemplateListView from '../../../../components/avuny/workout-templates/template-list-view';
import {
  canCreateWorkoutTemplate,
  summarizeWorkoutTemplate,
  type WorkoutTemplateSummary,
} from '../lib/template';
import { loadLocalSession } from '../../auth';
import { useEffectiveEntitlements } from '../../../entitlements';
import { getLocalWorkoutRepository } from '../../workouts';
import { getLocalWorkoutTemplateRepository } from '../lib/local-repository';
import { resolveWorkoutTemplateOwner } from '../lib/owner';
import type { WorkoutTemplateRepository } from '../lib/repository';
import { startWorkoutFromTemplate, type StartWorkoutPort } from '../lib/start';
import { templatesCopy } from '../../../i18n/screen-copy';
import { createTranslator } from '../../../i18n/translate';

export interface WorkoutTemplatesScreenProps {
  repository?: WorkoutTemplateRepository;
  /**
   * Signed-in owner, or explicit null for guest-local. When
   * omitted (the Workout tab app path), the container resolves
   * the signed-in local-session owner before loading, so My
   * Templates never reads guest rows for a signed-in user.
   */
  ownerUserId?: string | null;
  exerciseNamesById?: Readonly<Record<string, string>>;
  limits?: Readonly<Partial<Record<string, number | null>>>;
  locale?: 'en' | 'ar';
  onCreate?: () => void;
  /** Overrides the default start-from-template action (tests). */
  onStart?: (templateId: string) => void;
  /** Fired after the default start succeeds, so the route can
   * refresh the active-workout section above Quick start. */
  onStarted?: () => void;
  onEdit?: (templateId: string) => void;
  /** Overrides the local workout store for the default start. */
  workoutRepository?: StartWorkoutPort;
}

/**
 * Quick start container for the Workout tab: My Templates and
 * Example Templates sections, no separate tab (Khaled's model
 * change, 2026-12-12). Owns data and error state, exposes
 * callbacks; the Workout tab route decides navigation and mounts
 * this section (mounted in `workout.tsx` on agent-020's named
 * handoff, #18 comment 7672264422). Reads locally only, never
 * the network.
 * The default repository is the SQLite store on the local DB
 * (migration v6, C-for-wiring grant #18 comment 7670264506); an
 * injected repository prop still wins for tests/fixtures.
 */
export default function WorkoutTemplatesScreen(
  props: WorkoutTemplatesScreenProps,
) {
  const copy = templatesCopy(createTranslator(props.locale ?? 'en')).list;
  const [templates, setTemplates] = useState<WorkoutTemplateSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const starting = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ownerUserId = await resolveWorkoutTemplateOwner(
        props.ownerUserId,
        loadLocalSession,
      );
      const repo =
        props.repository ?? (await getLocalWorkoutTemplateRepository());
      if (cancelled) return { rows: [], names: props.exerciseNamesById ?? {} };
      const rows = await repo.list(ownerUserId);
      // Exercise name join against the landed Slice 3 catalog, read
      // through Slice 5's picker source on the same local DB.
      let names = props.exerciseNamesById;
      if (!names) {
        try {
          const picker = await getLocalWorkoutRepository();
          const exercises = await picker.listPickerExercises(ownerUserId);
          names = Object.fromEntries(exercises.map((e) => [e.id, e.name]));
        } catch {
          names = {};
        }
      }
      return { rows, names };
    })()
      .then(({ rows, names }) => {
        if (cancelled) return;
        setTemplates(
          rows.map((template) =>
            summarizeWorkoutTemplate(
              template,
              names,
              copy.exerciseFallback,
              copy.defaultTitle,
            ),
          ),
        );
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError(copy.loadError);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    props.repository,
    props.exerciseNamesById,
    props.ownerUserId,
    copy.loadError,
    copy.exerciseFallback,
    copy.defaultTitle,
  ]);

  // Slice 7 (#15): default path gates Create on the cached
  // entitlements (guest/default fallback); an explicit limits
  // prop or an injected repository (tests) keeps the old seam.
  const effective = useEffectiveEntitlements(
    props.ownerUserId,
    props.limits === undefined && !props.repository ? undefined : null,
  );
  const limits = props.limits ?? effective?.limits;
  const mine = templates.filter((template) => !template.isExample);
  const examples = templates.filter((template) => template.isExample);

  return (
    <WorkoutTemplateListView
      canCreate={canCreateWorkoutTemplate(mine.length, limits).allowed}
      copy={copy}
      error={error}
      exampleTemplates={examples}
      loading={loading}
      onCreate={() => props.onCreate?.()}
      onEdit={(templateId) => props.onEdit?.(templateId)}
      onStart={(templateId) => {
        if (props.onStart) {
          props.onStart(templateId);
          return;
        }
        if (starting.current) return;
        starting.current = true;
        setError(null);
        void (async () => {
          const ownerUserId = await resolveWorkoutTemplateOwner(
            props.ownerUserId,
            loadLocalSession,
          );
          const templateRepository =
            props.repository ?? (await getLocalWorkoutTemplateRepository());
          const workoutRepository =
            props.workoutRepository ?? (await getLocalWorkoutRepository());
          await startWorkoutFromTemplate({
            templateId,
            ownerUserId,
            templateRepository,
            workoutRepository,
          });
          props.onStarted?.();
        })()
          .catch(() => setError(copy.startError))
          .finally(() => {
            starting.current = false;
          });
      }}
      templates={mine}
    />
  );
}
