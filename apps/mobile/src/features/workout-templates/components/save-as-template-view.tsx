import { Pressable, Text, View } from 'react-native';
import type { SaveWorkoutAsTemplateErrorCode } from '../lib/save-as-template';

export interface WorkoutTemplateSaveAsTemplateCopy {
  title: string;
  body: string;
  save: string;
  dismiss: string;
  errors: Record<SaveWorkoutAsTemplateErrorCode, string>;
}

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
      <Pressable accessibilityRole="button" onPress={props.onDismiss}>
        <Text>{copy.dismiss}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={props.onSave}>
        <Text>{copy.save}</Text>
      </Pressable>
    </View>
  );
}
