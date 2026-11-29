import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_THRESHOLDS,
  GestureRecognizer,
  type Gesture,
  type GestureOptions,
} from './gestureRecognizer';
import { gestureToAction } from './gestures';

const T = DEFAULT_THRESHOLDS;

/** Drives the recognizer with a fake clock. */
function setup(opts: Partial<GestureOptions> = {}) {
  const got: Gesture[] = [];
  const options: GestureOptions = { singleTapMode: false, longPressMs: 600, ...opts };
  const r = new GestureRecognizer(
    (g) => got.push(g),
    () => options,
  );
  let now = 0;
  const wait = (ms: number) => {
    now += ms;
    vi.advanceTimersByTime(ms);
  };
  const tap = (x = 100, y = 100, id = 1, hold = 80) => {
    r.down(id, x, y, now);
    wait(hold);
    r.up(id, x, y, now);
  };
  const swipe = (dx: number, dy: number, ms = 200) => {
    r.down(1, 200, 200, now);
    for (let i = 1; i <= 4; i++) {
      wait(ms / 4);
      r.move(1, 200 + (dx * i) / 4, 200 + (dy * i) / 4);
    }
    r.up(1, 200 + dx, 200 + dy, now);
  };
  const kinds = () => got.map((g) => g.kind);
  return { r, got, kinds, wait, tap, swipe, now: () => now };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('taps', () => {
  it('double-tap is recognised immediately on the second tap', () => {
    const g = setup();
    g.tap();
    g.wait(150);
    g.tap();
    expect(g.kinds()).toEqual(['doubleTap']);
    g.wait(1000);
    expect(g.kinds()).toEqual(['doubleTap']); // no stray single tap afterwards
  });

  it('a lone tap is reported only after the double-tap window', () => {
    const g = setup();
    g.tap();
    expect(g.kinds()).toEqual([]);
    g.wait(T.doubleTapMs);
    expect(g.kinds()).toEqual(['tap']);
  });

  it('two slow taps are two single taps, not a double-tap', () => {
    const g = setup();
    g.tap();
    g.wait(T.doubleTapMs + 50);
    g.tap();
    g.wait(T.doubleTapMs);
    expect(g.kinds()).toEqual(['tap', 'tap']);
  });

  it('single-tap mode reports every tap at once', () => {
    const g = setup({ singleTapMode: true });
    g.tap();
    expect(g.kinds()).toEqual(['tap']);
  });

  it('a shaky tap (small movement) still counts', () => {
    const g = setup();
    g.r.down(1, 100, 100, 0);
    g.r.move(1, 100 + T.slopPx - 5, 100);
    g.wait(80);
    g.r.up(1, 100 + T.slopPx - 5, 100, g.now());
    g.wait(T.doubleTapMs);
    expect(g.kinds()).toEqual(['tap']);
  });

  it('two-finger tap', () => {
    const g = setup();
    g.r.down(1, 100, 100, 0);
    g.wait(30);
    g.r.down(2, 200, 100, g.now());
    g.wait(100);
    g.r.up(1, 100, 100, g.now());
    g.wait(40);
    g.r.up(2, 200, 100, g.now());
    expect(g.kinds()).toEqual(['twoFingerTap']);
  });
});

describe('long-press', () => {
  it('fires while the finger is still down, using the configured time', () => {
    const g = setup({ longPressMs: 900 });
    g.r.down(1, 100, 100, 0);
    g.wait(800);
    expect(g.kinds()).toEqual([]);
    g.wait(100);
    expect(g.kinds()).toEqual(['longPress']);
    g.r.up(1, 100, 100, g.now());
    g.wait(1000);
    expect(g.kinds()).toEqual(['longPress']); // release adds nothing
  });

  it('is cancelled by moving too far', () => {
    const g = setup();
    g.r.down(1, 100, 100, 0);
    g.wait(100);
    g.r.move(1, 100, 100 + T.slopPx + 10);
    g.wait(1000);
    expect(g.kinds()).not.toContain('longPress');
  });

  it('three-finger long-press', () => {
    const g = setup();
    g.r.down(1, 100, 100, 0);
    g.r.down(2, 150, 100, 0);
    g.r.down(3, 200, 100, 0);
    g.wait(T.threeFingerHoldMs);
    expect(g.kinds()).toEqual(['threeFingerLongPress']);
  });

  it('a hold between a tap and a long-press is reported as unrecognised', () => {
    const g = setup({ longPressMs: 600 });
    g.tap(100, 100, 1, 500);
    expect(g.got[0]).toMatchObject({ kind: 'unrecognised', fingers: 1 });
  });
});

describe('swipes', () => {
  it.each([
    [120, 0, 'swipeRight'],
    [-120, 0, 'swipeLeft'],
    [0, 120, 'swipeDown'],
    [0, -120, 'swipeUp'],
    [120, 40, 'swipeRight'], // a bit crooked is fine
  ])('dx=%i dy=%i → %s', (dx, dy, kind) => {
    const g = setup();
    g.swipe(dx, dy);
    expect(g.kinds()).toEqual([kind]);
  });

  it('a diagonal swipe is unrecognised rather than guessed', () => {
    const g = setup();
    g.swipe(100, 100);
    expect(g.got[0]).toMatchObject({ kind: 'unrecognised', reason: 'diagonal swipe' });
  });

  it('a very slow drag is not a swipe', () => {
    const g = setup();
    g.swipe(150, 0, T.swipeMaxMs + 400);
    expect(g.got[0]).toMatchObject({ kind: 'unrecognised', reason: 'swipe too slow' });
  });

  it('a swipe straight after a tap cancels the pending single tap', () => {
    const g = setup();
    g.tap();
    g.wait(100);
    g.swipe(0, 120);
    g.wait(1000);
    expect(g.kinds()).toEqual(['swipeDown']);
  });
});

it('cancel() forgets everything (no late gestures)', () => {
  const g = setup();
  g.tap();
  g.r.down(1, 100, 100, g.now());
  g.r.cancel();
  g.wait(2000);
  expect(g.kinds()).toEqual([]);
});

describe('gestureToAction', () => {
  const main = { screen: 'main' as const, singleTapMode: false };
  const g = (kind: Gesture['kind']): Gesture => ({ kind, fingers: 1, ms: 100 });

  it('maps the agreed gesture table on the main screen', () => {
    expect(gestureToAction(g('doubleTap'), main)).toEqual({ type: 'CAPTURE' });
    expect(gestureToAction(g('swipeRight'), main)).toEqual({ type: 'NEXT_MODE' });
    expect(gestureToAction(g('swipeLeft'), main)).toEqual({ type: 'PREV_MODE' });
    expect(gestureToAction(g('swipeDown'), main)).toEqual({ type: 'STOP_SPEAKING' });
    expect(gestureToAction(g('swipeUp'), main)).toEqual({ type: 'OPEN_SETTINGS' });
    expect(gestureToAction(g('longPress'), main)).toEqual({ type: 'REPEAT_LAST' });
    expect(gestureToAction(g('twoFingerTap'), main)).toEqual({ type: 'TOGGLE_DETAIL' });
    expect(gestureToAction(g('threeFingerLongPress'), main)).toEqual({ type: 'EXPORT_LOGS' });
    expect(gestureToAction(g('unrecognised'), main)).toBeNull();
  });

  it('a single tap captures only in single-tap mode', () => {
    expect(gestureToAction(g('tap'), main)).toBeNull();
    expect(gestureToAction(g('tap'), { ...main, singleTapMode: true })).toEqual({
      type: 'CAPTURE',
    });
  });

  it('on the settings screen, gestures move through and change options', () => {
    const settings = { screen: 'settings' as const, singleTapMode: false };
    expect(gestureToAction(g('swipeRight'), settings)).toEqual({ type: 'SETTINGS_NEXT' });
    expect(gestureToAction(g('swipeLeft'), settings)).toEqual({ type: 'SETTINGS_PREV' });
    expect(gestureToAction(g('doubleTap'), settings)).toEqual({ type: 'SETTINGS_CHANGE' });
    expect(gestureToAction(g('longPress'), settings)).toEqual({ type: 'REPEAT_LAST' });
    expect(gestureToAction(g('swipeDown'), settings)).toEqual({ type: 'CLOSE_SETTINGS' });
    expect(gestureToAction(g('swipeUp'), settings)).toEqual({ type: 'CLOSE_SETTINGS' });
    expect(gestureToAction(g('twoFingerTap'), settings)).toBeNull();
    expect(gestureToAction(g('tap'), settings)).toBeNull();
    expect(gestureToAction(g('tap'), { ...settings, singleTapMode: true })).toEqual({
      type: 'SETTINGS_CHANGE',
    });
  });

  it('on the tutorial screen, every gesture goes to the tutorial (except export logs)', () => {
    const tutorial = { screen: 'tutorial' as const, singleTapMode: false };
    for (const kind of ['tap', 'doubleTap', 'swipeDown', 'longPress', 'unrecognised'] as const)
      expect(gestureToAction(g(kind), tutorial)).toEqual({ type: 'TUTORIAL_INPUT', gesture: kind });
    expect(gestureToAction(g('threeFingerLongPress'), tutorial)).toEqual({ type: 'EXPORT_LOGS' });
  });
});
