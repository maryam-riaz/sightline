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
 * On the settings screen (src/settings/settingsMenu.ts):
 *   swipe right / left → SETTINGS_NEXT / SETTINGS_PREV
 *   double-tap (single tap in single-tap mode) → SETTINGS_CHANGE
 *   long-press → REPEAT_LAST (hear the current option again)
 *   swipe down or up → CLOSE_SETTINGS
 * On the tutorial screen (src/settings/onboarding.ts):
 *   every gesture → TUTORIAL_INPUT { gesture } (the tutorial checks it; nothing real happens)
 *   three-finger long-press still → EXPORT_LOGS
 *
 * Every gesture, recognised or not, is logged: log.debug('gesture', { kind, fingers, ms, ... }),
 * and during a user study also logStudy('gesture', ...) (src/study/studyLog.ts).
 */
import { useCallback, useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { AppAction } from '../../shared/events';
import { log } from '../lib/logger';
import { logStudy } from '../study/studyLog';
import { GestureRecognizer, type Gesture, type GestureOptions } from './gestureRecognizer';
import type { Screen } from './modes';

export interface GestureContext {
  screen: Screen;
  singleTapMode: boolean;
}

/** Which action a gesture triggers on the current screen (null = none). Pure, unit-tested. */
export function gestureToAction(g: Gesture, ctx: GestureContext): AppAction | null {
  if (g.kind === 'threeFingerLongPress') return { type: 'EXPORT_LOGS' };

  // Tutorial: every gesture (even unrecognised ones) goes to the tutorial, which checks it.
  if (ctx.screen === 'tutorial') return { type: 'TUTORIAL_INPUT', gesture: g.kind };

  if (ctx.screen === 'settings') {
    switch (g.kind) {
      case 'swipeRight':
        return { type: 'SETTINGS_NEXT' };
      case 'swipeLeft':
        return { type: 'SETTINGS_PREV' };
      case 'doubleTap':
        return { type: 'SETTINGS_CHANGE' };
      case 'tap':
        return ctx.singleTapMode ? { type: 'SETTINGS_CHANGE' } : null;
      case 'longPress':
        return { type: 'REPEAT_LAST' };
      case 'swipeDown':
      case 'swipeUp':
        return { type: 'CLOSE_SETTINGS' };
      default:
        return null;
    }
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
        // Study data: gesture errors = 'unrecognised' + gestures that did nothing (action null).
        logStudy('gesture', {
          kind: g.kind,
          fingers: g.fingers,
          ms: g.ms,
          screen: ctx.screen,
          action: action?.type ?? null,
          ...(g.reason ? { reason: g.reason } : {}),
        });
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
