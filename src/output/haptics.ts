/**
 * Vibration patterns. Owner: Member 2 (matched to the sound cues in cues.ts).
 *
 *  - Android Chrome only. iOS Safari and desktop browsers have no Vibration API, so vibrate() silently
 *    does nothing there.
 *  - "Vibration: off" in settings turns it off. App.tsx connects the live setting with bindHapticsSetting().
 *  - Chrome ignores vibrate() until the page has been tapped once (navigator.vibrate returns false, logged).
 *
 * Tests: haptics.test.ts. Feel every pattern on /dev.html (Android).
 */
import type { HapticName } from '../../shared/events';
import { log } from '../lib/logger';

/**
 * Milliseconds: vibrate, pause, vibrate, ... Starting values; tune them on a phone so each is
 * recognisable by feel alone (deaf-blind users rely on this): short tap, medium pulse, double tap,
 * long double buzz, tiny tick.
 */
export const PATTERNS: Record<HapticName, number[]> = {
  capture: [30],
  success: [40, 60, 40],
  error: [200, 100, 200],
  modeChange: [80],
  tick: [10],
};

let isOn: () => boolean = () => true;

/** App.tsx connects the live "Vibration" setting here. Default: on. */
export function bindHapticsSetting(check: () => boolean): void {
  isOn = check;
}

/** False on iOS Safari and desktop browsers. */
export function hapticsSupported(): boolean {
  const nav = (globalThis as { navigator?: { vibrate?: unknown } }).navigator;
  return typeof nav?.vibrate === 'function';
}

export function vibrate(name: HapticName): void {
  if (!hapticsSupported()) return;
  let on = true;
  try {
    on = isOn();
  } catch {
    /* keep the default */
  }
  if (!on) {
    log.debug('cue.play', { haptic: name, muted: true });
    return;
  }
  try {
    const ok = (globalThis.navigator as Navigator).vibrate(PATTERNS[name]);
    log.debug('cue.play', { haptic: name, ok });
  } catch (e) {
    log.debug('cue.play', { haptic: name, ok: false, message: (e as Error).message });
  }
}
