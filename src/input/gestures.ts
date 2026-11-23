/**
 * Gesture → AppAction mapping. Gesture engine owner: Member 3 (thresholds, single-tap mode, long-press timing).
 * Each member wires the gestures of their own feature (see list below).
 *
 * STATUS: STUB. A single tap anywhere = CAPTURE, so the skeleton is usable.
 *
 * TODO: implement the agreed gesture map with @use-gesture/react (useGesture):
 *   double-tap anywhere     → CAPTURE        [Member 1] (single tap if settings.singleTapMode [Member 3])
 *   swipe left / right      → NEXT_MODE / PREV_MODE   [Member 2]
 *   long-press (≥ settings.longPressMs) → REPEAT_LAST   [Member 3]
 *   two-finger tap          → TOGGLE_DETAIL  [Member 1]
 *   swipe down              → STOP_SPEAKING  [Member 2]
 *   swipe up                → OPEN_SETTINGS  [Member 3]
 *   three-finger long-press → EXPORT_LOGS    [Member 2] (hidden; for us, not users)
 *  [ ] log every recognised gesture: log.debug('gesture', { kind, fingers, ms })
 *  [ ] make thresholds generous (motor impairments): tune at the Day 5 pilot
 *  [ ] tests for the pure "classify gesture" function if you extract one
 */
import { useCallback } from 'react';
import type { AppAction } from '../../shared/events';
import { log } from '../lib/logger';

export function useAppGestures(onAction: (a: AppAction) => void) {
  const onClick = useCallback(() => {
    log.debug('gesture', { kind: 'tap', stub: true });
    onAction({ type: 'CAPTURE' });
  }, [onAction]);

  // Spread onto the full-screen surface: <div {...bind()} />
  return () => ({ onClick });
}
