import { Pressable, Text, View } from 'react-native';
import type { WorkoutTemplateSummary } from '../lib/template';

export interface WorkoutTemplateListCopy {
  /** Workout tab section heading. */
  quickStart: string;
  myTemplates: string;
  exampleTemplates: string;
  loading: string;
  emptyTitle: string;
  emptyBody: string;
  examplesEmpty: string;
  create: string;
  start: string;
  edit: string;
  limitReached: string;
  loadError: string;
  startError: string;
  exerciseCount: (count: number) => string;
  setCount: (count: number) => string;
}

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
  return (
    <View>
      <Text>{template.title}</Text>
      <Text>
        {copy.exerciseCount(template.exerciseCount)} ·{' '}
        {copy.setCount(template.setCount)}
      </Text>
      {template.exerciseNames.length > 0 ? (
        <Text>{template.exerciseNames.join(', ')}</Text>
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
    <View>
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
