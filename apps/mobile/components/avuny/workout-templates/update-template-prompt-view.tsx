import { Pressable, Text, View } from 'react-native';
import type { WorkoutTemplateUpdatePromptCopy } from '@avuny/workout-contracts';

export type { WorkoutTemplateUpdatePromptCopy };

export interface WorkoutTemplateUpdatePromptViewProps {
  copy: WorkoutTemplateUpdatePromptCopy;
  templateTitle: string;
  onAccept: () => void;
  onDecline: () => void;
}

/**
 * Optional update-template prompt after finishing (spec R4), pure
 * view: copy and callbacks arrive as props. Decline ("keep") is the
 * default; the container persists only on accept, through
 * `resolveUpdateWorkoutTemplatePrompt`. Example templates never
 * reach this view (read-only).
 */
export default function WorkoutTemplateUpdatePromptView(
  props: WorkoutTemplateUpdatePromptViewProps,
) {
  const { copy } = props;
  return (
    <View>
      <Text>{copy.title(props.templateTitle)}</Text>
      <Text>{copy.body}</Text>
      <Pressable accessibilityRole="button" onPress={props.onDecline}>
        <Text>{copy.keep}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={props.onAccept}>
        <Text>{copy.update}</Text>
      </Pressable>
    </View>
  );
}
