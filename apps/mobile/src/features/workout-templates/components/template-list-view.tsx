import { Pressable, Text, View } from 'react-native';
import { contentDirection } from '../../../i18n/content-direction';
import type { WorkoutTemplateSummary } from '../lib/template';
import type { WorkoutTemplateListCopy } from '@avuny/workout-contracts';

/**
 * Inset for the Quick start block. The Workout tab's own container pads by
 * 16 (`workout-view.tsx`), and these rows sit under it: without the same
 * inset the rows start at the screen edge and a long exercise list runs off
 * the leading edge in Arabic (#179).
 */
const INSET = 16;

export type { WorkoutTemplateListCopy };

export interface WorkoutTemplateListViewProps {
  copy: WorkoutTemplateListCopy;
  /** The owner's own templates (My Templates). */
  templates: WorkoutTemplateSummary[];
  /** Seeded read-only examples (Example Templates); start-only. */
  exampleTemplates: WorkoutTemplateSummary[];
  loading: boolean;
  error: string | null;
  canCreate: boolean;
  onCreate: () => void;
  onStart: (templateId: string) => void;
  onEdit: (templateId: string) => void;
}

function TemplateRow(props: {
  copy: WorkoutTemplateListCopy;
  template: WorkoutTemplateSummary;
  editable: boolean;
  onStart: (templateId: string) => void;
  onEdit: (templateId: string) => void;
}) {
  const { copy, template } = props;
  // The row's content is data, not chrome: its direction comes from the
  // text itself, so English names lay out LTR inside an Arabic screen and
  // Arabic names lay out RTL inside an English one (#179).
  const names = template.exerciseNames.join(', ');
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ writingDirection: contentDirection(template.title) }}>
        {template.title}
      </Text>
      <Text>
        {copy.exerciseCount(template.exerciseCount)} ·{' '}
        {copy.setCount(template.setCount)}
      </Text>
      {names.length > 0 ? (
        <Text
          style={{ flexShrink: 1, writingDirection: contentDirection(names) }}
        >
          {names}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => props.onStart(template.id)}
      >
        <Text>{copy.start}</Text>
      </Pressable>
      {props.editable ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => props.onEdit(template.id)}
        >
          <Text>{copy.edit}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Quick start section of the Workout tab (Khaled's model change,
 * 2026-12-12): My Templates and Example Templates live here, not in
 * a separate tab. Pure view (books web pattern): copy and data
 * arrive as props, callbacks leave; the container owns data and
 * error state. Starting a template copies it into an active
 * workout; edits during that workout never change the template.
 */
export default function WorkoutTemplateListView(
  props: WorkoutTemplateListViewProps,
) {
  const { copy } = props;
  const ready = !props.loading && !props.error;
  return (
    <View style={{ gap: 4, paddingHorizontal: INSET }}>
      <Text>{copy.quickStart}</Text>
      {props.loading ? <Text>{copy.loading}</Text> : null}
      {props.error ? (
        <Text accessibilityRole="alert">{props.error}</Text>
      ) : null}
      <Text>{copy.myTemplates}</Text>
      {ready && props.templates.length === 0 ? (
        <View>
          <Text>{copy.emptyTitle}</Text>
          <Text>{copy.emptyBody}</Text>
        </View>
      ) : null}
      {props.templates.map((template) => (
        <TemplateRow
          copy={copy}
          editable
          key={template.id}
          onEdit={props.onEdit}
          onStart={props.onStart}
          template={template}
        />
      ))}
      {props.canCreate ? (
        <Pressable accessibilityRole="button" onPress={props.onCreate}>
          <Text>{copy.create}</Text>
        </Pressable>
      ) : (
        <Text>{copy.limitReached}</Text>
      )}
      <Text>{copy.exampleTemplates}</Text>
      {ready && props.exampleTemplates.length === 0 ? (
        <Text>{copy.examplesEmpty}</Text>
      ) : null}
      {props.exampleTemplates.map((template) => (
        <TemplateRow
          copy={copy}
          editable={false}
          key={template.id}
          onEdit={props.onEdit}
          onStart={props.onStart}
          template={template}
        />
      ))}
    </View>
  );
}
