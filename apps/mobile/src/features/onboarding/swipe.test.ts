import { describe, expect, it, vi } from 'vitest';

import { decideSwipe, makeSwipeHandlers } from './swipe';

/**
 * F1 on issue 109: a slide advances on a horizontal swipe, forwards and back. The
 * decision is pure so both directions are testable without a device; the
 * handlers below are the same ones the screen attaches to its container.
 */
describe('the onboarding swipe (F1)', () => {
  it('goes forward on a leftward swipe and back on a rightward one', () => {
    expect(decideSwipe(-80, 10)).toBe('next');
    expect(decideSwipe(80, 10)).toBe('back');
  });

  it('ignores a swipe shorter than the threshold', () => {
    expect(decideSwipe(-40, 5)).toBeNull();
    expect(decideSwipe(40, 5)).toBeNull();
  });

  it('ignores a gesture that is mostly vertical, so a scroll never moves a slide', () => {
    expect(decideSwipe(-70, 90)).toBeNull();
    expect(decideSwipe(70, -90)).toBeNull();
  });

  it('does not claim the gesture until it is clearly horizontal', () => {
    const handlers = makeSwipeHandlers({ onNext: vi.fn(), onBack: vi.fn() });
    expect(handlers.onStartShouldSetPanResponder()).toBe(false);
    expect(handlers.onMoveShouldSetPanResponder(null, { dx: -20, dy: 0 })).toBe(false);
    expect(handlers.onMoveShouldSetPanResponder(null, { dx: -90, dy: 4 })).toBe(true);
  });

  it('calls the right side on release, once', () => {
    const onNext = vi.fn();
    const onBack = vi.fn();
    const handlers = makeSwipeHandlers({ onNext, onBack });
    handlers.onPanResponderRelease(null, { dx: -120, dy: 8 });
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onBack).not.toHaveBeenCalled();
    handlers.onPanResponderRelease(null, { dx: 120, dy: 8 });
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
