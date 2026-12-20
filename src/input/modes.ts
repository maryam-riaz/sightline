/**
 * App state machine. Owner: Member 2 (mode switching is part of Read mode). Tests: modes.test.ts.
 * Pure reducer, no side effects, so it's easy to test and reason about.
 * Side effects (speaking, sounds, API calls) live in App.tsx.
 */
import type { Detail, Mode } from '../../shared/schemas';

export type Status = 'idle' | 'capturing' | 'thinking' | 'speaking' | 'error';
/** 'tutorial': gestures are practised, never acted on (Member 3, src/settings/onboarding.ts). */
export type Screen = 'main' | 'settings' | 'tutorial';

export interface AppState {
  mode: Mode;
  detail: Detail;
  status: Status;
  screen: Screen;
  /** What is shown in captions and repeated on long-press. */
  lastMessage: string;
}

export const MODES: Mode[] = ['describe', 'read'];

/** The mode after `mode` when swiping (step = +1 next, -1 previous). */
export function stepMode(mode: Mode, step: 1 | -1): Mode {
  const i = MODES.indexOf(mode);
  return MODES[(i + step + MODES.length) % MODES.length];
}

export const MODE_LABELS: Record<Mode, string> = {
  describe: 'Describe mode',
  read: 'Read mode',
};

/**
 * What the app says when the length changes (two-finger tap, or the operator's study condition),
 * in the words of the current mode. Read mode reads, it doesn't describe: Short gives the key facts
 * (name, expiry, price, dose), Detailed all the text (DECISIONS.md → Read mode).
 */
export const DETAIL_LABELS: Record<Mode, Record<Detail, string>> = {
  describe: { short: 'Short descriptions', detailed: 'Detailed descriptions' },
  read: { short: 'Short reading. Key facts only.', detailed: 'Detailed reading. All the text.' },
};

export const initialState: AppState = {
  mode: 'describe',
  detail: 'short',
  status: 'idle',
  screen: 'main',
  lastMessage: 'Double tap anywhere to describe what is in front of you.',
};

export type StateEvent =
  | { type: 'NEXT_MODE' }
  | { type: 'PREV_MODE' }
  | { type: 'SET_DETAIL'; detail: Detail }
  | { type: 'TOGGLE_DETAIL' }
  | { type: 'STATUS'; status: Status }
  /**
   * Speech started (say() in src/output/say.ts): 'speaking', but NOT while a capture is running.
   * A mode name or "Still working" said during a capture must keep it busy, or isBusy() would let a
   * second capture start.
   */
  | { type: 'SPEECH_START' }
  /** Speech finished: back to 'idle' ONLY if still 'speaking' (a capture may have started meanwhile). */
  | { type: 'SPEECH_DONE' }
  | { type: 'MESSAGE'; message: string }
  | { type: 'SCREEN'; screen: Screen };

export function reducer(state: AppState, ev: StateEvent): AppState {
  switch (ev.type) {
    case 'NEXT_MODE':
    case 'PREV_MODE': {
      const mode = stepMode(state.mode, ev.type === 'NEXT_MODE' ? 1 : -1);
      return { ...state, mode, lastMessage: MODE_LABELS[mode] };
    }
    case 'TOGGLE_DETAIL':
      return { ...state, detail: state.detail === 'short' ? 'detailed' : 'short' };
    case 'SET_DETAIL':
      return { ...state, detail: ev.detail };
    case 'STATUS':
      return { ...state, status: ev.status };
    case 'SPEECH_START':
      return isBusy(state) ? state : { ...state, status: 'speaking' };
    case 'SPEECH_DONE':
      return state.status === 'speaking' ? { ...state, status: 'idle' } : state;
    case 'MESSAGE':
      return { ...state, lastMessage: ev.message };
    case 'SCREEN':
      return { ...state, screen: ev.screen };
  }
}

/** No new capture while one is in flight (the user hears BUSY_MESSAGE instead). */
export function isBusy(s: AppState): boolean {
  return s.status === 'capturing' || s.status === 'thinking';
}

/**
 * Said when the user asks for a capture while one is still running: the app is never silent.
 * Same pattern as the error messages (format.read.ts): what is happening, then what to do.
 */
export const BUSY_MESSAGE = 'Still working. Please wait.';
