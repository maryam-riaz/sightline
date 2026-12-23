/**
 * Runs `fn` on every user gesture that browsers accept for starting audio. Owner: Member 2.
 *
 * Listens on `window` in the CAPTURE phase, so `fn` runs inside the real touch event, before React
 * and the gesture engine see it. That matters on iOS Safari: speech and Web Audio only unlock inside
 * the event handler itself, and the gesture engine reports some gestures later, from a timer
 * (a single tap after the double-tap window, a long-press). App.tsx's unlock calls on the first
 * action stay as a backup.
 *
 * One tap fires pointerup, touchend and click, so `fn` must be cheap and safe to call repeatedly.
 */
const EVENTS = ['pointerup', 'touchend', 'click', 'keydown'] as const;

export function onEveryUserGesture(fn: () => void): void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  const run = (event: Event) => {
    try {
      // Launch and recovery taps speak directly. Priming either audio engine
      // here would compete with that first utterance before the click handler.
      if (event.target instanceof Element && event.target.closest('[data-spoken-start]')) return;
      fn();
    } catch {
      /* unlocking audio must never break a gesture */
    }
  };
  for (const type of EVENTS) window.addEventListener(type, run, { capture: true, passive: true });
}
