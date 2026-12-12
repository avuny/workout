import { useEffect, useState } from 'react';
import WorkoutTemplateListView from '../components/template-list-view';
import {
  canCreateWorkoutTemplate,
  summarizeWorkoutTemplate,
  type WorkoutTemplateSummary,
} from '../lib/template';
import {
  createInMemoryWorkoutTemplateRepository,
  type WorkoutTemplateRepository,
} from '../lib/repository';
import { workoutTemplatesAr } from '../locales/ar';
import { workoutTemplatesEn } from '../locales/en';

export interface WorkoutTemplatesScreenProps {
  repository?: WorkoutTemplateRepository;
  /** Signed-in owner, or null for guest-local (default). */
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
 * this section (mount named on sync #18 for agent-020). Reads
 * locally only, never the network. The default repository is the
 * interim in-memory one until the allocated v6 migration lands
 * the SQLite implementation in `LOCAL_MIGRATIONS`.
 */
export default function WorkoutTemplatesScreen(
  props: WorkoutTemplatesScreenProps,
) {
  const copy = (props.locale === 'ar' ? workoutTemplatesAr : workoutTemplatesEn)
    .list;
  const [repository] = useState(
    () => props.repository ?? createInMemoryWorkoutTemplateRepository(),
  );
  const [templates, setTemplates] = useState<WorkoutTemplateSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    repository
      .list(props.ownerUserId ?? null)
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
  }, [repository, props.exerciseNamesById, props.ownerUserId, copy.loadError]);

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
