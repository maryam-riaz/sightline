/**
 * Gesture engine: pointer events on the full-screen surface → AppActions. Owner: Member 3.
 *
 * The engine only DETECTS gestures (gestureRecognizer.ts) and maps them to the actions in
 * shared/events.ts. What each action does lives in the owner's own handler (see App.tsx).
 *
 * Gesture map (docs/DECISIONS.md → Interaction):
 *   double-tap anywhere            → CAPTURE         [M1]  (single tap in single-tap mode [M3])
 *   swipe right / left             → NEXT_MODE / PREV_MODE   [M2]
 *   long-press (settings.longPressMs) → REPEAT_LAST  [M3]
 *   two-finger tap                 → TOGGLE_DETAIL   [M1]
 *   swipe down                     → STOP_SPEAKING   [M2]
 *   swipe up                       → OPEN_SETTINGS   [M3]
 *   three-finger long-press        → EXPORT_LOGS     (hidden; for the team, not users)
 * On the settings screen: swipe down → CLOSE_SETTINGS (the settings screen PR adds the rest).
 *
 * Every gesture, recognised or not, is logged: log.debug('gesture', { kind, fingers, ms, ... }).
 */
import { useCallback, useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { AppAction } from '../../shared/events';
import { log } from '../lib/logger';
import { GestureRecognizer, type Gesture, type GestureOptions } from './gestureRecognizer';
import type { Screen } from './modes';

export interface GestureContext {
  screen: Screen;
  singleTapMode: boolean;
}

/** Which action a gesture triggers on the current screen (null = none). Pure, unit-tested. */
export function gestureToAction(g: Gesture, ctx: GestureContext): AppAction | null {
  if (g.kind === 'threeFingerLongPress') return { type: 'EXPORT_LOGS' };

  if (ctx.screen === 'settings') {
    if (g.kind === 'swipeDown') return { type: 'CLOSE_SETTINGS' };
    return null;
  }

  switch (g.kind) {
    case 'tap':
      return ctx.singleTapMode ? { type: 'CAPTURE' } : null;
    case 'doubleTap':
      return { type: 'CAPTURE' };
    case 'swipeRight':
      return { type: 'NEXT_MODE' };
    case 'swipeLeft':
      return { type: 'PREV_MODE' };
    case 'swipeDown':
      return { type: 'STOP_SPEAKING' };
    case 'swipeUp':
      return { type: 'OPEN_SETTINGS' };
    case 'longPress':
      return { type: 'REPEAT_LAST' };
    case 'twoFingerTap':
      return { type: 'TOGGLE_DETAIL' };
    default:
      return null;
  }
}

export interface AppGestureOptions extends GestureContext {
  longPressMs: number;
}

/**
 * Spread the result onto the full-screen surface: <div {...bind()} />.
 * The surface needs `touch-action: none` (styles.css) so the browser doesn't scroll/zoom.
 */
export function useAppGestures(onAction: (a: AppAction) => void, options: AppGestureOptions) {
  // Refs so the recognizer is created once but always sees the latest settings/screen/handler.
  const optionsRef = useRef(options);
  const onActionRef = useRef(onAction);
  const recognizerRef = useRef<GestureRecognizer | null>(null);
  useEffect(() => {
    optionsRef.current = options;
    onActionRef.current = onAction;
  });

  useEffect(() => {
    const r = new GestureRecognizer(
      (g) => {
        const ctx = optionsRef.current;
        const action = gestureToAction(g, ctx);
        log.debug('gesture', { ...g, screen: ctx.screen, action: action?.type ?? null });
        if (action) onActionRef.current(action);
      },
      (): GestureOptions => ({
        singleTapMode: optionsRef.current.singleTapMode,
        longPressMs: optionsRef.current.longPressMs,
      }),
    );
    recognizerRef.current = r;
    return () => {
      r.dispose();
      recognizerRef.current = null;
    };
  }, []);

  return useCallback(
    () => ({
      onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        // Keep receiving this finger's events even if it slides off the element.
        e.currentTarget.setPointerCapture?.(e.pointerId);
        recognizerRef.current?.down(e.pointerId, e.clientX, e.clientY, e.timeStamp);
      },
      onPointerMove: (e: ReactPointerEvent<HTMLElement>) =>
        recognizerRef.current?.move(e.pointerId, e.clientX, e.clientY),
      onPointerUp: (e: ReactPointerEvent<HTMLElement>) =>
        recognizerRef.current?.up(e.pointerId, e.clientX, e.clientY, e.timeStamp),
      onPointerCancel: () => recognizerRef.current?.cancel(),
      // Long-press would otherwise open the browser's context menu / text selection.
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    }),
    [],
  );
}
