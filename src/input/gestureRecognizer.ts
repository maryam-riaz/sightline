/**
 * Gesture recognizer: raw pointer events in, named gestures out. Owner: Member 3.
 *
 * Pure logic, no React and no DOM, so every gesture can be unit-tested with fake timers
 * (gestureRecognizer.test.ts). gestures.ts feeds it pointer events and maps gestures to AppActions.
 *
 * Why not @use-gesture/react: it covers drags and pinches, but double-tap, two-finger tap and
 * three-finger long-press would still need custom code on top. One small recognizer is easier
 * to test, tune and explain in the viva.
 *
 * Thresholds are deliberately GENEROUS (motor impairments, elderly users, blindfolded testers);
 * tune them from the Day 5 pilot logs: every gesture, including unrecognised ones, is reported
 * with its duration and movement.
 */

export type GestureKind =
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

export interface Gesture {
  kind: GestureKind;
  /** Most fingers on the screen at once during the gesture. */
  fingers: number;
  /** Time from first finger down to the gesture being recognised. */
  ms: number;
  /** Displacement of a one-finger gesture, px. */
  dx?: number;
  dy?: number;
  /** For 'unrecognised': why. */
  reason?: string;
}

export interface GestureThresholds {
  /** Max press time for a tap. */
  tapMaxMs: number;
  /** Max finger movement for taps and long-presses (px). Generous for tremor. */
  slopPx: number;
  /** Max time between the end of the first tap and the end of the second. */
  doubleTapMs: number;
  /** Min distance for a swipe (px). */
  swipeMinPx: number;
  /** Max duration of a swipe. */
  swipeMaxMs: number;
  /** A swipe must move this many times further along its main axis than across it. */
  swipeAxisRatio: number;
  /** Hold time for the hidden three-finger long-press. */
  threeFingerHoldMs: number;
}

export const DEFAULT_THRESHOLDS: GestureThresholds = {
  tapMaxMs: 400,
  slopPx: 30,
  doubleTapMs: 500,
  swipeMinPx: 60,
  swipeMaxMs: 1200,
  swipeAxisRatio: 1.5,
  threeFingerHoldMs: 1500,
};

export interface GestureOptions {
  /** One tap = 'tap' immediately (no waiting to see whether a second tap follows). */
  singleTapMode: boolean;
  /** Hold time for long-press (from settings). */
  longPressMs: number;
  thresholds?: Partial<GestureThresholds>;
}

export interface Timers {
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
}

const realTimers: Timers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

interface Pointer {
  x0: number;
  y0: number;
  x: number;
  y: number;
}

export class GestureRecognizer {
  private pointers = new Map<number, Pointer>();
  private t0 = 0;
  private maxFingers = 0;
  /** Largest distance any finger moved from where it went down. */
  private maxMove = 0;
  /** A long-press already fired for this touch; ignore the release. */
  private fired = false;
  private holdTimer: unknown = null;
  /** First tap of a possible double-tap. */
  private pendingTap: { timer: unknown; t0: number } | null = null;

  constructor(
    private readonly emit: (g: Gesture) => void,
    private readonly getOptions: () => GestureOptions,
    private readonly timers: Timers = realTimers,
  ) {}

  private get th(): GestureThresholds {
    return { ...DEFAULT_THRESHOLDS, ...this.getOptions().thresholds };
  }

  down(id: number, x: number, y: number, t: number): void {
    if (this.pointers.size === 0) {
      this.t0 = t;
      this.maxFingers = 0;
      this.maxMove = 0;
      this.fired = false;
    }
    this.pointers.set(id, { x0: x, y0: y, x, y });
    this.maxFingers = Math.max(this.maxFingers, this.pointers.size);

    // (Re)arm the hold timer for the current number of fingers.
    this.clearHold();
    const n = this.pointers.size;
    if (n === 1) this.armHold(1, 'longPress', this.getOptions().longPressMs);
    if (n === 3) this.armHold(3, 'threeFingerLongPress', this.th.threeFingerHoldMs);
  }

  move(id: number, x: number, y: number): void {
    const p = this.pointers.get(id);
    if (!p) return;
    p.x = x;
    p.y = y;
    this.maxMove = Math.max(this.maxMove, Math.hypot(x - p.x0, y - p.y0));
    if (this.maxMove > this.th.slopPx) this.clearHold();
  }

  up(id: number, x: number, y: number, t: number): void {
    const p = this.pointers.get(id);
    if (!p) return;
    this.move(id, x, y);
    this.pointers.delete(id);
    if (this.pointers.size > 0) return; // wait until every finger is lifted
    this.clearHold();
    if (this.fired) return;

    const th = this.th;
    const ms = Math.round(t - this.t0);
    const fingers = this.maxFingers;

    if (fingers === 1) {
      const dx = Math.round(p.x - p.x0);
      const dy = Math.round(p.y - p.y0);
      const dist = Math.hypot(dx, dy);

      if (dist >= th.swipeMinPx) {
        this.cancelPendingTap();
        if (ms > th.swipeMaxMs) return this.unrecognised(fingers, ms, 'swipe too slow', dx, dy);
        const ax = Math.abs(dx);
        const ay = Math.abs(dy);
        if (ax >= th.swipeAxisRatio * ay)
          return this.emit({ kind: dx > 0 ? 'swipeRight' : 'swipeLeft', fingers, ms, dx, dy });
        if (ay >= th.swipeAxisRatio * ax)
          return this.emit({ kind: dy > 0 ? 'swipeDown' : 'swipeUp', fingers, ms, dx, dy });
        return this.unrecognised(fingers, ms, 'diagonal swipe', dx, dy);
      }

      if (this.maxMove <= th.slopPx && ms <= th.tapMaxMs) return this.onTap(ms);
      if (this.maxMove > th.slopPx)
        return this.unrecognised(fingers, ms, 'moved too little for a swipe', dx, dy);
      return this.unrecognised(fingers, ms, 'held too long for a tap, too short for a long-press');
    }

    if (fingers === 2) {
      // Two fingers rarely land and lift at exactly the same time: allow a bit longer than a tap.
      if (this.maxMove <= th.slopPx && ms <= th.tapMaxMs * 1.5)
        return this.emit({ kind: 'twoFingerTap', fingers, ms });
      return this.unrecognised(fingers, ms, 'two-finger touch was not a tap');
    }

    return this.unrecognised(fingers, ms, `${fingers}-finger touch`);
  }

  /** Browser took the touch away (e.g. a system gesture). Forget everything. */
  cancel(): void {
    this.pointers.clear();
    this.clearHold();
    this.cancelPendingTap();
  }

  /** Stop all timers (component unmount). */
  dispose(): void {
    this.cancel();
  }

  private onTap(ms: number) {
    if (this.getOptions().singleTapMode) {
      this.emit({ kind: 'tap', fingers: 1, ms });
      return;
    }
    if (this.pendingTap) {
      const total = Math.round(this.t0 - this.pendingTap.t0 + ms);
      this.cancelPendingTap();
      this.emit({ kind: 'doubleTap', fingers: 1, ms: total });
      return;
    }
    const t0 = this.t0;
    this.pendingTap = {
      t0,
      timer: this.timers.set(() => {
        this.pendingTap = null;
        this.emit({ kind: 'tap', fingers: 1, ms });
      }, this.th.doubleTapMs),
    };
  }

  private armHold(fingers: number, kind: GestureKind, holdMs: number) {
    this.holdTimer = this.timers.set(() => {
      this.holdTimer = null;
      if (this.pointers.size !== fingers || this.maxMove > this.th.slopPx || this.fired) return;
      this.fired = true;
      this.cancelPendingTap();
      this.emit({ kind, fingers, ms: holdMs });
    }, holdMs);
  }

  private clearHold() {
    if (this.holdTimer !== null) this.timers.clear(this.holdTimer);
    this.holdTimer = null;
  }

  private cancelPendingTap() {
    if (this.pendingTap) this.timers.clear(this.pendingTap.timer);
    this.pendingTap = null;
  }

  private unrecognised(fingers: number, ms: number, reason: string, dx?: number, dy?: number) {
    this.emit({ kind: 'unrecognised', fingers, ms, reason, dx, dy });
  }
}
