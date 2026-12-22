import { createContext, useContext, useEffect, useState } from 'react';
import { FROZEN_FOR_CAPTURE } from '../../../src/features/workouts/lib/capture-clock';

const NowContext = createContext<Date | null>(null);

/**
 * The capture build holds this clock still: `lib/capture-clock.ts` carries the
 * measurement that makes it necessary. Nothing the frames assert depends on
 * it - Sets and Volume come from the rows - and the frame that matters is the
 * strip moving on a completed set.
 */

/**
 * The clock the session screen renders against (#240).
 *
 * The tick lives here rather than in the screen. Held in the screen it
 * re-rendered the whole session once a second - every exercise row, every
 * set field, every control - for two numbers that had changed. A context
 * update re-renders only the consumers, so a tick now costs the elapsed text
 * and the strip's duration text and nothing else.
 *
 * That is not only a rendering cost. The capture harness drives the app
 * through uiautomator, and uiautomator waits for a window to go idle before
 * it will dump one. A screen that re-rendered its whole tree every second
 * never went idle: the harness could not see a single control on the session
 * screen, and the frame it did take showed a screen full of controls the
 * harness insisted were absent. One tick, one subtree, and the screen has
 * quiet between seconds again.
 *
 * `frozen` is for tests and screenshots: given a time, the clock does not
 * tick and every consumer renders against it.
 */
export function NowProvider({
  frozen,
  children,
}: {
  frozen?: Date;
  children: React.ReactNode;
}) {
  const [now, setNow] = useState<Date>(() => frozen ?? new Date());

  useEffect(() => {
    if (frozen) {
      setNow(frozen);
      return;
    }
    if (FROZEN_FOR_CAPTURE) {
      // One line at mount, the same shape as theme-resolved: a capture run
      // states which clock it ran against instead of inferring it from pixels.
      console.info('capture-clock:frozen');
      return;
    }
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [frozen]);

  return <NowContext.Provider value={now}>{children}</NowContext.Provider>;
}

export function useNow(): Date {
  const now = useContext(NowContext);
  if (now === null) {
    throw new Error('useNow() must be used inside a NowProvider');
  }
  return now;
}
