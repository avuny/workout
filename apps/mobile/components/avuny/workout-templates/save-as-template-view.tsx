import { View } from 'react-native';
import { Card } from '../../ui/card';
import { OutlineButton, PrimaryButton } from '../../ui/kit';
import { Text } from '../../ui/text';
import type { SaveWorkoutAsTemplateErrorCode } from '../../../src/features/workout-templates/lib/save-as-template';
import type { WorkoutTemplateSaveAsTemplateCopy } from '@avuny/workout-contracts';

export type { WorkoutTemplateSaveAsTemplateCopy };

export interface WorkoutTemplateSaveAsTemplateViewProps {
  copy: WorkoutTemplateSaveAsTemplateCopy;
  error?: SaveWorkoutAsTemplateErrorCode;
  onSave: () => void;
  onDismiss: () => void;
}

/**
 * Save-as-template action after finishing (spec R2), pure view: copy
 * and callbacks arrive as props. The container persists through
 * `saveWorkoutAsTemplate` and surfaces its coded refusal through
 * `copy.errors`; nothing here waits on the network.
 *
 * The prompt is a card in the Workout tab's own visual language
 * (#257): the same bounded surface as a template row, the save
 * action primary and the dismiss action secondary, side by side so
 * the row mirrors in Arabic. The horizontal inset matches the
 * Quick start block below it (`template-list-view.tsx`), since the
 * tab route mounts this prompt with no padding of its own.
 */
export default function WorkoutTemplateSaveAsTemplateView(
  props: WorkoutTemplateSaveAsTemplateViewProps,
) {
  const { copy } = props;
  return (
    <View className="px-4 pb-4">
      <Card>
        <Text accessibilityRole="header" variant="title">
          {copy.title}
        </Text>
        <Text tone="muted">{copy.body}</Text>
        {props.error ? (
          <Text accessibilityRole="alert" tone="danger">
            {copy.errors[props.error]}
          </Text>
        ) : null}
        <View className="flex-row gap-3 pt-2">
          <View className="flex-1">
            {/* The capture leg has to dismiss this prompt before it can see
                the tab underneath it, and the copy is translated, so the
                control needs a name that is not the words on it (#241).
                Each testID names what the press does. */}
            <OutlineButton
              height={48}
              testID="save-workout-as-template-dismiss"
              title={copy.dismiss}
              onPress={props.onDismiss}
            />
          </View>
          <View className="flex-1">
            <PrimaryButton
              testID="save-workout-as-template-save"
              title={copy.save}
              onPress={props.onSave}
            />
          </View>
        </View>
      </Card>
    </View>
  );
}
