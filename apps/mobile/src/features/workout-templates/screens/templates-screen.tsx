import { useEffect, useState } from 'react';
import WorkoutTemplateListView from '../components/template-list-view';
import {
  canCreateWorkoutTemplate,
  summarizeWorkoutTemplate,
  type WorkoutTemplateSummary,
} from '../lib/template';
import { loadLocalSession } from '../../auth';
import { getLocalWorkoutTemplateRepository } from '../lib/local-repository';
import { resolveWorkoutTemplateOwner } from '../lib/owner';
import type { WorkoutTemplateRepository } from '../lib/repository';
import { workoutTemplatesAr } from '../locales/ar';
import { workoutTemplatesEn } from '../locales/en';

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
  limits?: Readonly<Partial<Record<string, number>>>;
  locale?: 'en' | 'ar';
  onCreate?: () => void;
  onStart?: (templateId: string) => void;
  onEdit?: (templateId: string) => void;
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
  const copy = (props.locale === 'ar' ? workoutTemplatesAr : workoutTemplatesEn)
    .list;
  const [templates, setTemplates] = useState<WorkoutTemplateSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ownerUserId = await resolveWorkoutTemplateOwner(
        props.ownerUserId,
        loadLocalSession,
      );
      const repo =
        props.repository ?? (await getLocalWorkoutTemplateRepository());
      if (cancelled) return [];
      return repo.list(ownerUserId);
    })()
      .then((rows) => {
        if (cancelled) return;
        setTemplates(
          rows.map((template) =>
            summarizeWorkoutTemplate(template, props.exerciseNamesById ?? {}),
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
  ]);

  const mine = templates.filter((template) => !template.isExample);
  const examples = templates.filter((template) => template.isExample);

  return (
    <WorkoutTemplateListView
      canCreate={canCreateWorkoutTemplate(mine.length, props.limits).allowed}
      copy={copy}
      error={error}
      exampleTemplates={examples}
      loading={loading}
      onCreate={() => props.onCreate?.()}
      onEdit={(templateId) => props.onEdit?.(templateId)}
      onStart={(templateId) => props.onStart?.(templateId)}
      templates={mine}
    />
  );
}
