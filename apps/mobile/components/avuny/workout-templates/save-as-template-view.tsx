import { Pressable, Text, View } from 'react-native';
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
 */
export default function WorkoutTemplateSaveAsTemplateView(
  props: WorkoutTemplateSaveAsTemplateViewProps,
) {
  const { copy } = props;
  return (
    <View>
      <Text>{copy.title}</Text>
      <Text>{copy.body}</Text>
      {props.error ? <Text>{copy.errors[props.error]}</Text> : null}
      {/* The capture leg has to dismiss this prompt before it can see the tab
          underneath it, and the copy is translated, so the control needs a name
          that is not the words on it (#241). Each testID names what the press
          does, not where the control sits. */}
      <Pressable
        accessibilityRole="button"
        testID="save-workout-as-template-dismiss"
        onPress={props.onDismiss}
      >
        <Text>{copy.dismiss}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        testID="save-workout-as-template-save"
        onPress={props.onSave}
      >
        <Text>{copy.save}</Text>
      </Pressable>
    </View>
  );
}
