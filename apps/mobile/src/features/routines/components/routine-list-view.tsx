import { Pressable, Text, View } from 'react-native';
import type { RoutineSummary } from '../lib/routine';

export interface RoutineListCopy {
  title: string;
  loading: string;
  emptyTitle: string;
  emptyBody: string;
  create: string;
  start: string;
  edit: string;
  limitReached: string;
  exerciseCount: (count: number) => string;
  setCount: (count: number) => string;
}

export interface RoutineListViewProps {
  copy: RoutineListCopy;
  routines: RoutineSummary[];
  loading: boolean;
  error: string | null;
  canCreate: boolean;
  onCreate: () => void;
  onStart: (routineId: string) => void;
  onEdit: (routineId: string) => void;
}

/**
 * Pure view (books web pattern): copy and data arrive as props,
 * callbacks leave; the container owns data and error state.
 */
export default function RoutineListView(props: RoutineListViewProps) {
  const { copy } = props;
  return (
    <View>
      <Text>{copy.title}</Text>
      {props.loading ? <Text>{copy.loading}</Text> : null}
      {props.error ? (
        <Text accessibilityRole="alert">{props.error}</Text>
      ) : null}
      {!props.loading && !props.error && props.routines.length === 0 ? (
        <View>
          <Text>{copy.emptyTitle}</Text>
          <Text>{copy.emptyBody}</Text>
        </View>
      ) : null}
      {props.routines.map((routine) => (
        <View key={routine.id}>
          <Text>{routine.title}</Text>
          <Text>
            {copy.exerciseCount(routine.exerciseCount)} ·{' '}
            {copy.setCount(routine.setCount)}
          </Text>
          {routine.exerciseNames.length > 0 ? (
            <Text>{routine.exerciseNames.join(', ')}</Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => props.onStart(routine.id)}
          >
            <Text>{copy.start}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => props.onEdit(routine.id)}
          >
            <Text>{copy.edit}</Text>
          </Pressable>
        </View>
      ))}
      {props.canCreate ? (
        <Pressable accessibilityRole="button" onPress={props.onCreate}>
          <Text>{copy.create}</Text>
        </Pressable>
      ) : (
        <Text>{copy.limitReached}</Text>
      )}
    </View>
  );
}
