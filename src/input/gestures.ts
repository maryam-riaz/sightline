/**
 * Gesture → AppAction mapping. Owner: Member 1.
 *
 * STATUS: STUB. A single tap anywhere = CAPTURE, so the skeleton is usable.
 *
 * TODO (Member 1): implement the agreed gesture map with @use-gesture/react (useGesture):
 *   double-tap anywhere     → CAPTURE        (single tap instead if settings.singleTapMode)
 *   swipe left / right      → NEXT_MODE / PREV_MODE
 *   long-press (≥ settings.longPressMs) → REPEAT_LAST
 *   two-finger tap          → TOGGLE_DETAIL
 *   swipe down              → STOP_SPEAKING
 *   swipe up                → OPEN_SETTINGS
 *   three-finger long-press → EXPORT_LOGS    (hidden; for us, not users)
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
