/**
 * Spoken, interactive tutorial. Owner: Member 3. Pure logic (no React, no DOM); tested in onboarding.test.ts.
 *
 * Plays on first launch (settings.onboarded === false) and from settings → "Replay tutorial".
 * Each step explains one gesture, then asks the user to try it. The tutorial only moves on when
 * the right gesture is detected; a wrong one is named ("That was a swipe left, not a double tap.
 * Try again: double tap anywhere on the screen."). Practice gestures never trigger the real
 * action (no photo, no API call).
 * Swipe down skips the whole tutorial; it is also the gesture of the last step, so it can't clash.
 * The wording follows the settings ("tap" in single-tap mode, the real hold time).
 *
 * HCI: learning by doing with immediate feedback (Norman: feedback), errors named and recoverable,
 * one gesture at a time (low memory load), always skippable and replayable (user control).
 *
 * When the gesture map changes (docs/DECISIONS.md → Interaction), update STEPS too.
 */
import type { GestureName } from '../../shared/events';
import { DEFAULT_SETTINGS, tapWord, type Settings } from './settings';

export interface TutorialStep {
  id: 'capture' | 'mode' | 'repeat' | 'detail' | 'settings' | 'stop';
  /** Gestures that complete this step. */
  expect: (s: Settings) => readonly GestureName[];
  /** What the gesture does, then "try it now". */
  say: (s: Settings) => string;
  /** Just the gesture, for a retry: "Try again: <tryIt>." */
  tryIt: (s: Settings) => string;
  /** Spoken when the step is done. */
  done: string;
  /** Extra advice for a common mistake on this step. */
  hint?: Partial<Record<GestureName, string>>;
}

/** "double tap" or "tap" in single-tap mode (lower case, for the middle of a sentence). */
const captureWord = (s: Settings) => tapWord(s).toLowerCase();

export const STEPS: readonly TutorialStep[] = [
  {
    id: 'capture',
    expect: (s) => [s.singleTapMode ? 'tap' : 'doubleTap'],
    say: (s) =>
      `To describe what is in front of you, ${captureWord(s)} anywhere on the screen. ` +
      `Try it now: ${captureWord(s)}.`,
    tryIt: (s) => `${captureWord(s)} anywhere on the screen`,
    done: 'Well done. That takes a photo and describes it.',
    hint: { tap: 'Tap twice, quickly.' },
  },
  {
    id: 'mode',
    expect: () => ['swipeRight', 'swipeLeft'],
    say: () =>
      'To switch between Describe mode and Read mode, swipe right or left with one finger. ' +
      'Try it now: swipe right.',
    tryIt: () => 'swipe right with one finger',
    done: 'Good. The app then says the new mode. Keep swiping to reach the menu with all modes and voice commands.',
  },
  {
    id: 'repeat',
    expect: () => ['longPress'],
    say: (s) =>
      `To hear the last thing again, press and hold one finger for ${s.longPressMs / 1000} seconds. ` +
      'Try it now: press and hold.',
    tryIt: () => 'press and hold one finger',
    done: 'Good. That repeats the last description.',
    hint: { tap: 'Keep your finger down a little longer.', doubleTap: 'Keep your finger down.' },
  },
  {
    id: 'detail',
    expect: () => ['twoFingerTap'],
    say: () =>
      'To switch between short and detailed descriptions, tap once with two fingers. ' +
      'Try it now: two finger tap.',
    tryIt: () => 'tap once with two fingers',
    done: 'Good. That changes how much you hear.',
    hint: {
      tap: 'Use two fingers at the same time.',
      doubleTap: 'Use two fingers at the same time.',
    },
  },
  {
    id: 'settings',
    expect: () => ['swipeUp'],
    say: () =>
      'To open settings, swipe up. There you can change the speech rate, tap mode and more. ' +
      'Try it now: swipe up.',
    tryIt: () => 'swipe up',
    done: 'Good. That opens settings.',
  },
  {
    id: 'stop',
    expect: () => ['swipeDown'],
    say: () =>
      'Last one. Swipe down at any time to stop speaking. Swipe down now to finish the tutorial.',
    tryIt: () => 'swipe down',
    done: '',
  },
];

const SKIP_GESTURE: GestureName = 'swipeDown';

/**
 * Bystander and privacy notice (proposal → ethics; DECISIONS.md → Privacy), spoken in the welcome so
 * every new user hears it once, even if they skip the rest. Same wording as the study's session
 * script: "Please don't point the camera at people's faces."
 */
export const BYSTANDER_NOTICE = "Please don't point the camera at other people.";

export const PHOTO_NOTICE = `Photos are sent to Google Gemini to be described, and Sightline does not keep them. ${BYSTANDER_NOTICE}`;

export const WELCOME =
  'Welcome to Sightline. This app describes what your camera sees and reads text aloud. ' +
  `${PHOTO_NOTICE} ` +
  'Hold the phone in front of you, screen facing you, camera facing out. ' +
  'This tutorial teaches each gesture. Swipe down at any time to skip it.';

const finished = (s: Settings) =>
  'Tutorial finished. You can replay it from settings. Describe mode. ' +
  `Point the camera and ${captureWord(s)} anywhere to describe.`;
const SKIPPED = 'Tutorial skipped. You can replay it from settings. Describe mode.';

/** Shown on first launch: speech is only allowed after the first touch. */
export const TAP_TO_START = 'Tap anywhere to start the tutorial.';

export type TutorialState =
  { phase: 'waiting' } | { phase: 'running'; step: number } | { phase: 'done'; skipped: boolean };

export type TutorialEvent = 'start' | 'next' | 'retry' | 'skip' | 'finish';

export interface TutorialResult {
  state: TutorialState;
  event: TutorialEvent;
  /** What to say (and caption). */
  message: string;
}

export const WAITING: TutorialState = { phase: 'waiting' };

/** How a gesture is named back to the user when it was the wrong one. */
const GESTURE_NAMES: Record<GestureName, string> = {
  tap: 'a single tap',
  doubleTap: 'a double tap',
  longPress: 'a press and hold',
  twoFingerTap: 'a two finger tap',
  threeFingerLongPress: 'a three finger hold',
  swipeLeft: 'a swipe left',
  swipeRight: 'a swipe right',
  swipeUp: 'a swipe up',
  swipeDown: 'a swipe down',
  unrecognised: '',
};

/** Start at step 1 (first launch after the first touch, or replay from settings). */
export function startTutorial(s: Settings): TutorialResult {
  return {
    state: { phase: 'running', step: 0 },
    event: 'start',
    message: `${WELCOME} ${STEPS[0].say(s)}`,
  };
}

/** What a gesture does during the tutorial. Pure: returns the next state and what to say. */
export function handleTutorialGesture(
  state: TutorialState,
  gesture: GestureName,
  s: Settings,
): TutorialResult {
  if (state.phase !== 'running') return startTutorial(s);

  const step = STEPS[state.step];
  const isLast = state.step === STEPS.length - 1;

  if (step.expect(s).includes(gesture)) {
    if (isLast) return finish(false, s);
    const next = state.step + 1;
    return {
      state: { phase: 'running', step: next },
      event: 'next',
      message: `${step.done} ${STEPS[next].say(s)}`,
    };
  }

  if (gesture === SKIP_GESTURE) return finish(true, s);

  // Short on purpose: name what they did and what was wanted, then only the gesture again.
  // Repeating the whole explanation right after "That was a two finger tap" made it sound as if
  // the two finger tap was the gesture being explained (pilot, 2026-11-29).
  const wanted = GESTURE_NAMES[step.expect(s)[0]];
  const what =
    gesture === 'unrecognised'
      ? "I didn't catch that."
      : `That was ${GESTURE_NAMES[gesture]}, not ${wanted}. ${step.hint?.[gesture] ?? ''}`.trim();
  return { state, event: 'retry', message: `${what} Try again: ${step.tryIt(s)}.` };
}

function finish(skipped: boolean, s: Settings): TutorialResult {
  return {
    state: { phase: 'done', skipped },
    event: skipped ? 'skip' : 'finish',
    message: skipped ? SKIPPED : finished(s),
  };
}

/** For captions: "Tutorial · step 2 of 6". */
export function tutorialStatus(state: TutorialState): string {
  return state.phase === 'running'
    ? `Tutorial · step ${state.step + 1} of ${STEPS.length}`
    : 'Tutorial';
}

/** The whole script with default settings (the dev page uses it as a long text to speak). */
export const TUTORIAL_SCRIPT: string[] = [WELCOME, ...STEPS.map((st) => st.say(DEFAULT_SETTINGS))];
