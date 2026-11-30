/**
 * Names shared across tracks: what a gesture can trigger, which sounds exist,
 * and which log events exist. Using these unions (instead of free strings)
 * means a typo is a compile error, not a silent bug.
 */

/** Everything a gesture can ask the app to do. Member 3 owns the gesture engine; each member maps their feature's gestures. */
export type AppAction =
  | { type: 'CAPTURE' }
  | { type: 'NEXT_MODE' }
  | { type: 'PREV_MODE' }
  | { type: 'REPEAT_LAST' }
  | { type: 'TOGGLE_DETAIL' }
  | { type: 'STOP_SPEAKING' }
  | { type: 'OPEN_SETTINGS' }
  | { type: 'CLOSE_SETTINGS' }
  // Settings screen navigation (Member 3). Added 2026-11-25, see DECISIONS.md → "Shared contract changes".
  | { type: 'SETTINGS_NEXT' }
  | { type: 'SETTINGS_PREV' }
  | { type: 'SETTINGS_CHANGE' }
  // Tutorial (Member 3): every gesture goes to the tutorial, which checks it. Added 2026-11-26.
  | { type: 'TUTORIAL_INPUT'; gesture: GestureName }
  | { type: 'EXPORT_LOGS' };

/** Gestures the gesture engine recognises (src/input/gestureRecognizer.ts). Member 3. */
export type GestureName =
  | 'tap'
  | 'doubleTap'
  | 'longPress'
  | 'twoFingerTap'
  | 'threeFingerLongPress'
  | 'swipeLeft'
  | 'swipeRight'
  | 'swipeUp'
  | 'swipeDown'
  /** Touched the screen but it matched nothing (useful for counting gesture errors). */
  | 'unrecognised';

/** Sound cues. Member 2 implements the engine; everyone just calls playCue(name). */
export type CueName = 'capture' | 'thinking' | 'success' | 'error' | 'modeChange' | 'settings';

/** Vibration patterns. Member 2 implements; Android only (iOS ignores silently). */
export type HapticName = 'capture' | 'success' | 'error' | 'modeChange' | 'tick';

/**
 * Debug/diagnostic log event names. Add new ones here so the debug panel
 * and anyone grepping logs can find them.
 */
export type LogEventName =
  | 'app.start'
  | 'app.error'
  | 'camera.start'
  | 'camera.error'
  | 'gesture'
  | 'action'
  | 'capture.start'
  | 'capture.done'
  | 'api.request'
  | 'api.response'
  | 'api.error'
  | 'speech.start'
  | 'speech.end'
  | 'speech.error'
  | 'cue.play'
  | 'settings.change'
  | 'tutorial.step'
  | 'mode.change'
  | 'logs.export'
  | 'dev';

/** Study events (Member 3 coordinates the study). Kept separate from debug logs; exported per participant. */
export type StudyEventName =
  | 'session.start'
  | 'session.end'
  | 'task.start'
  | 'task.end'
  | 'capture'
  | 'response.spoken'
  | 'repeat'
  | 'error'
  // Added 2026-11-29 (Member 3), see DECISIONS.md → "Shared contract changes".
  /** Operator switched short ↔ detailed. */
  | 'condition.start'
  /** Every gesture, recognised or not ('unrecognised' ones are counted as gesture errors). */
  | 'gesture';
