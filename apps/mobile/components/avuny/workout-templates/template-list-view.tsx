import { View } from 'react-native';
import { contentDirection } from '../../../src/i18n/content-direction';
import { OutlineButton, PrimaryButton } from '../../ui/kit';
import { Text } from '../../ui/text';
import { useTheme } from '../../ui/theme';
import { typeStyle } from '../../ui/type-scale';
import type { WorkoutTemplateSummary } from '../../../src/features/workout-templates/lib/template';
import type { WorkoutTemplateListCopy } from '@avuny/workout-contracts';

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
  const theme = useTheme();
  const { copy, template } = props;
  // The row's content is data, not chrome: its direction comes from the
  // text itself, so English names lay out LTR inside an Arabic screen and
  // Arabic names lay out RTL inside an English one (#179).
  const names = template.exerciseNames.join(', ');
  return (
    <View
      style={{
        backgroundColor: theme.color.card,
        borderColor: theme.color.border,
        borderWidth: theme.border.hairline,
        borderRadius: theme.radius.lg,
        padding: theme.spacing.lg,
        gap: theme.spacing.sm,
      }}
    >
      <Text
        style={{
          ...typeStyle('rowTitle'),
          color: theme.color.cardForeground,
          writingDirection: contentDirection(template.title),
        }}
      >
        {template.title}
      </Text>
      <Text
        style={{ ...typeStyle('meta'), color: theme.color.mutedForeground }}
      >
        {copy.exerciseCount(template.exerciseCount)} ·{' '}
        {copy.setCount(template.setCount)}
      </Text>
      {names.length > 0 ? (
        <Text
          style={{
            ...typeStyle('body'),
            color: theme.color.mutedForeground,
            flexShrink: 1,
            writingDirection: contentDirection(names),
          }}
        >
          {names}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          gap: theme.spacing.md,
          marginTop: theme.spacing.sm,
        }}
      >
        <View style={{ flex: 1 }}>
          <PrimaryButton
            title={copy.start}
            onPress={() => props.onStart(template.id)}
          />
        </View>
        {props.editable ? (
          <View style={{ flex: 1 }}>
            <OutlineButton
              height={48}
              title={copy.edit}
              onPress={() => props.onEdit(template.id)}
            />
          </View>
        ) : null}
      </View>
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
  const theme = useTheme();
  const { copy } = props;
  const ready = !props.loading && !props.error;
  const sectionHeading = {
    ...typeStyle('label'),
    color: theme.color.mutedForeground,
  } as const;
  return (
    // Inset for the Quick start block. The Workout tab's own container pads
    // by the same amount (`workout-view.tsx`), and these rows sit under it:
    // without the same inset the rows start at the screen edge and a long
    // exercise list runs off the leading edge in Arabic (#179).
    <View
      style={{
        gap: theme.spacing.xl,
        // The Workout tab's own container pads by 16 and these rows sit
        // under it: without the same inset the rows start at the screen
        // edge and a long exercise list runs off the leading edge in
        // Arabic (#179). spacing.lg is that 16.
        paddingHorizontal: theme.spacing.lg,
      }}
    >
      {/* No "Quick start" heading (#65): it had nothing of its own under
          it, so it read as a heading the content failed to load under.
          "My Templates" is the first heading now, and the empty-state
          card sits under it, not orphaned at the top. */}
      {props.loading ? (
        <Text
          style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}
        >
          {copy.loading}
        </Text>
      ) : null}
      {props.error ? (
        <Text
          accessibilityRole="alert"
          style={{ ...typeStyle('body'), color: theme.color.destructive }}
        >
          {props.error}
        </Text>
      ) : null}
      <View style={{ gap: theme.spacing.sm }}>
        <Text accessibilityRole="header" style={sectionHeading}>
          {copy.myTemplates}
        </Text>
        <View style={{ gap: theme.spacing.md }}>
          {ready && props.templates.length === 0 ? (
            <View
              style={{
                backgroundColor: theme.color.muted,
                borderRadius: theme.radius.lg,
                padding: theme.spacing.lg,
                gap: theme.spacing.sm,
              }}
            >
              <Text
                style={{
                  ...typeStyle('rowTitle'),
                  color: theme.color.foreground,
                }}
              >
                {copy.emptyTitle}
              </Text>
              <Text
                style={{
                  ...typeStyle('body'),
                  color: theme.color.mutedForeground,
                }}
              >
                {copy.emptyBody}
              </Text>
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
            <OutlineButton
              title={copy.create}
              onPress={props.onCreate}
              testID="templates-create"
            />
          ) : (
            <Text
              style={{
                ...typeStyle('meta'),
                color: theme.color.mutedForeground,
              }}
            >
              {copy.limitReached}
            </Text>
          )}
        </View>
      </View>
      <View style={{ gap: theme.spacing.sm }}>
        <Text accessibilityRole="header" style={sectionHeading}>
          {copy.exampleTemplates}
        </Text>
        <View style={{ gap: theme.spacing.md }}>
          {ready && props.exampleTemplates.length === 0 ? (
            <Text
              style={{
                ...typeStyle('body'),
                color: theme.color.mutedForeground,
              }}
            >
              {copy.examplesEmpty}
            </Text>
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
      </View>
    </View>
  );
}
