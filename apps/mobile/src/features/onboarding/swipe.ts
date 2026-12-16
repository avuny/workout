/**
 * The swipe half of U6's F1 (issue 109): slides advance on Next *and* on a
 * horizontal swipe, in both directions.
 *
 * The decision is a pure function so it can be tested without a device or a
 * gesture library: react-native's own PanResponder is enough here and the
 * project has no gesture dependency, which is deliberate - a swipe between
 * three fixed screens does not justify adding one.
 */
export type SwipeDirection = 'next' | 'back';

/**
 * A swipe counts when it is mostly horizontal, travels further than the
 * threshold, and beats its own vertical travel - so a scroll or a tap never
 * moves a slide.
 */
export function decideSwipe(
  dx: number,
  dy: number,
  threshold = 60,
): SwipeDirection | null {
  if (Math.abs(dx) < threshold) return null;
  if (Math.abs(dx) <= Math.abs(dy)) return null;
  return dx < 0 ? 'next' : 'back';
}

type GestureLike = { dx: number; dy: number };

/** The PanResponder callbacks, kept apart so a test can drive them directly. */
export function makeSwipeHandlers({
  onNext,
  onBack,
  threshold = 60,
}: {
  onNext: () => void;
  onBack: () => void;
  threshold?: number;
}) {
  return {
    onStartShouldSetPanResponder: () => false,
    // Only claim the gesture once it is clearly horizontal, so a tap on the
    // button underneath still reaches the button.
    onMoveShouldSetPanResponder: (_event: unknown, gesture: GestureLike) =>
      decideSwipe(gesture.dx, gesture.dy, threshold) !== null,
    onPanResponderRelease: (_event: unknown, gesture: GestureLike) => {
      const direction = decideSwipe(gesture.dx, gesture.dy, threshold);
      if (direction === 'next') onNext();
      if (direction === 'back') onBack();
    },
  };
}
