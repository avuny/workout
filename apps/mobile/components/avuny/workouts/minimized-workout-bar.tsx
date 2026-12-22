import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../ui/text';
import { elapsedSeconds, restRemainingSeconds } from '../../../src/features/workouts/lib/timing';
import { formatDuration } from '../../../src/features/workouts/lib/units';
import { workoutTitle } from '../../../src/features/workouts/lib/workout-logic';
import type { Workout } from '../../../src/features/workouts/types';
import type { MinimizedWorkoutBarCopy } from '@avuny/workout-contracts';

export type { MinimizedWorkoutBarCopy };

/**
 * Minimized workout bar shown on every tab while a workout is active.
 * Pure view: elapsed and rest derive from the persisted workout row's
 * timestamps and the `now` prop, never from a local counter, so the
 * bar is correct after backgrounding, kill and relaunch.
 */
export function MinimizedWorkoutBar({
  copy,
  workout,
  now,
  onPress,
}: {
  copy: MinimizedWorkoutBarCopy & { defaultTitle: (date: string) => string };
  workout: Workout | null;
  now: Date;
  onPress: () => void;
}) {
  if (!workout || workout.status !== 'active' || workout.deletedAt !== null)
    return null;
  const rest = restRemainingSeconds(workout, now);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.bar}>
      <View style={styles.text}>
        <Text style={styles.title}>
          {workoutTitle(workout, copy.defaultTitle)}
        </Text>
        <Text
          accessibilityLiveRegion="none"
          importantForAccessibility="no"
          style={styles.tabular}
        >
          {copy.inProgress} · {formatDuration(elapsedSeconds(workout, now))}
          {rest > 0 ? ` · ${copy.rest} ${formatDuration(rest)}` : ''}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 16, paddingVertical: 12 },
  text: { gap: 2 },
  title: { fontSize: 16, fontWeight: '700' },
  // Equal-width digits: a timer whose digits change width makes the line
  // jump, and a text node whose width changes re-measures its parent.
  tabular: { fontVariant: ['tabular-nums'] },
});
