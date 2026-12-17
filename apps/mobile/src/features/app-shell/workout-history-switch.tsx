import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Segmented } from '../../ui/kit';

export type WorkoutTabSegment = 'workout' | 'history';

/**
 * The Workout tab's two segments (issue 153): the workout itself, and the history
 * that used to be a tab of its own.
 *
 * One segmented control rather than a second navigation pattern: the kit's
 * `Segmented` is what the auth screens already use to swap two views, so the
 * app has one way of doing this. Stage 2 of issue 150 replaces it with the restyled
 * `SegmentedTabs`; that is an import change here and nothing else.
 *
 * Only the active segment is mounted. History reads its list from SQLite on
 * mount, so keeping both alive would cost a query on every tab switch for a
 * list nobody is looking at.
 */
export function WorkoutHistorySwitch({
  workout,
  history,
  labels,
  initial = 'workout',
}: {
  workout: ReactNode;
  history: ReactNode;
  labels: { workout: string; history: string };
  initial?: WorkoutTabSegment;
}): ReactNode {
  const [segment, setSegment] = useState<WorkoutTabSegment>(initial);
  return (
    <View>
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <Segmented<WorkoutTabSegment>
          options={[
            { value: 'workout', label: labels.workout },
            { value: 'history', label: labels.history },
          ]}
          value={segment}
          onChange={setSegment}
          testID="workout-segment"
        />
      </View>
      {segment === 'workout' ? workout : history}
    </View>
  );
}
