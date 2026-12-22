import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Segmented } from '../../../components/ui/kit';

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
    // `flex: 1` is load-bearing, not tidying: the tab scene bounds this view,
    // and without it the two segments' scrollers size to their content and
    // overflow the scene instead of scrolling inside it.
    <View style={{ flex: 1 }}>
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
      <View style={{ flex: 1 }}>{segment === 'workout' ? workout : history}</View>
    </View>
  );
}
