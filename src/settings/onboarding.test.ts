import { describe, expect, it } from 'vitest';
import type { GestureName } from '../../shared/events';
import {
  handleTutorialGesture,
  PHOTO_NOTICE,
  startTutorial,
  STEPS,
  tutorialStatus,
  WAITING,
  WELCOME,
  type TutorialState,
} from './onboarding';
import { DEFAULT_SETTINGS } from './settings';

const s = DEFAULT_SETTINGS;
const single = { ...DEFAULT_SETTINGS, singleTapMode: true };
const at = (id: (typeof STEPS)[number]['id']): TutorialState => ({
  phase: 'running',
  step: STEPS.findIndex((st) => st.id === id),
});

/** Plays a list of gestures from the start and returns the last result. */
function play(gestures: GestureName[], settings = s) {
  let r = startTutorial(settings);
  for (const g of gestures) r = handleTutorialGesture(r.state, g, settings);
  return r;
}

const RIGHT_WAY: GestureName[] = [
  'doubleTap',
  'swipeRight',
  'longPress',
  'twoFingerTap',
  'swipeUp',
  'swipeDown',
];

describe('tutorial: starting', () => {
  it('the first touch on the waiting screen starts step 1', () => {
    const r = handleTutorialGesture(WAITING, 'tap', s);
    expect(r.event).toBe('start');
    expect(r.state).toEqual({ phase: 'running', step: 0 });
    expect(r.message.startsWith(WELCOME)).toBe(true);
    expect(r.message).toContain('Try it now: double tap.');
  });

  it('every step asks the user to try the gesture', () => {
    for (const st of STEPS) expect(st.say(s)).toMatch(/now/i);
  });
});

describe('tutorial: moving through the steps', () => {
  it('the right gestures, in order, finish the tutorial', () => {
    const r = play(RIGHT_WAY);
    expect(r.event).toBe('finish');
    expect(r.state).toEqual({ phase: 'done', skipped: false });
    expect(r.message).toContain('Tutorial finished');
    expect(r.message).toContain('double tap anywhere to describe');
  });

  it('the right gesture says "done" for this step, then the next step', () => {
    const r = handleTutorialGesture(at('capture'), 'doubleTap', s);
    expect(r.event).toBe('next');
    expect(r.state).toEqual(at('mode'));
    expect(r.message).toBe(`${STEPS[0].done} ${STEPS[1].say(s)}`);
  });

  it('swiping either way completes the mode step', () => {
    expect(handleTutorialGesture(at('mode'), 'swipeLeft', s).event).toBe('next');
    expect(handleTutorialGesture(at('mode'), 'swipeRight', s).event).toBe('next');
  });
});

describe('tutorial: wrong gestures', () => {
  it('names the wrong gesture and the wanted one, then only the gesture again', () => {
    const r = handleTutorialGesture(at('repeat'), 'swipeLeft', s);
    expect(r.event).toBe('retry');
    expect(r.state).toEqual(at('repeat'));
    expect(r.message).toBe(
      'That was a swipe left, not a press and hold. Try again: press and hold one finger.',
    );
  });

  it('a retry never repeats the explanation (it made the wrong gesture sound right)', () => {
    // Pilot 2026-11-29: "That was a two finger tap. To describe what is in front of you…"
    // was heard as "two finger tap describes". The explanation is only said once per step.
    const r = handleTutorialGesture(at('capture'), 'twoFingerTap', s);
    expect(r.message).toBe(
      'That was a two finger tap, not a double tap. Try again: double tap anywhere on the screen.',
    );
    expect(r.message).not.toContain('To describe');
  });

  it('gives a hint for a common mistake', () => {
    expect(handleTutorialGesture(at('capture'), 'tap', s).message).toBe(
      'That was a single tap, not a double tap. Tap twice, quickly. ' +
        'Try again: double tap anywhere on the screen.',
    );
    expect(handleTutorialGesture(at('repeat'), 'tap', s).message).toContain('a little longer');
  });

  it('an unrecognised touch is "I didn\'t catch that"', () => {
    const r = handleTutorialGesture(at('detail'), 'unrecognised', s);
    expect(r.event).toBe('retry');
    expect(r.message.startsWith("I didn't catch that. ")).toBe(true);
  });
});

describe('tutorial: skipping', () => {
  it('swipe down on any step but the last skips the whole tutorial', () => {
    for (const st of STEPS.slice(0, -1)) {
      const r = handleTutorialGesture(at(st.id), 'swipeDown', s);
      expect(r.event).toBe('skip');
      expect(r.state).toEqual({ phase: 'done', skipped: true });
      expect(r.message).toContain('replay it from settings');
    }
  });

  it('the welcome says how to skip', () => {
    expect(WELCOME).toContain('Swipe down at any time to skip');
  });

  it('the welcome warns about bystanders and says where photos go, before any skip', () => {
    expect(WELCOME).toContain(PHOTO_NOTICE);
    expect(PHOTO_NOTICE).toContain('Google Gemini');
    expect(PHOTO_NOTICE).toContain('other people');
    // Heard even by a user who skips at the first chance (the skip hint comes last).
    expect(WELCOME.indexOf(PHOTO_NOTICE)).toBeLessThan(WELCOME.indexOf('Swipe down'));
    expect(startTutorial(s).message).toContain(PHOTO_NOTICE);
  });
});

describe('tutorial: follows the settings', () => {
  it('says "tap" and expects a single tap in single-tap mode', () => {
    const start = startTutorial(single);
    expect(start.message).toContain('Try it now: tap.');
    expect(start.message).not.toContain('double tap');
    expect(handleTutorialGesture(start.state, 'tap', single).event).toBe('next');
    expect(handleTutorialGesture(start.state, 'doubleTap', single).event).toBe('retry');
    expect(play(['tap', ...RIGHT_WAY.slice(1)], single).event).toBe('finish');
  });

  it('a single tap is wrong in double-tap mode', () => {
    expect(handleTutorialGesture(at('capture'), 'tap', s).event).toBe('retry');
  });

  it('says the real hold time', () => {
    expect(STEPS[2].say({ ...s, longPressMs: 1200 })).toContain('for 1.2 seconds');
  });
});

describe('tutorial: captions', () => {
  it('shows the step number', () => {
    expect(tutorialStatus(at('mode'))).toBe(`Tutorial · step 2 of ${STEPS.length}`);
    expect(tutorialStatus(WAITING)).toBe('Tutorial');
  });
});
