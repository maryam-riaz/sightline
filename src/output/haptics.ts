/**
 * Vibration patterns. Owner: Member 2 (matched to the sound cues in cues.ts).
 * Works on Android Chrome. iOS Safari has no Vibration API, so calls must silently do nothing.
 *
 * STATUS: STUB.
 *
 * TODO (Member 2):
 *  [ ] if ('vibrate' in navigator) navigator.vibrate(PATTERNS[name])
 *  [ ] tune patterns so each is distinguishable by feel alone (deaf-blind users rely on this)
 *  [ ] respect settings.haptics
 */
import type { HapticName } from '../../shared/events';
import { log } from '../lib/logger';

/** Milliseconds: vibrate, pause, vibrate, ... Starting values; tune them. */
export const PATTERNS: Record<HapticName, number[]> = {
  capture: [30],
  success: [40, 60, 40],
  error: [200, 100, 200],
  modeChange: [80],
  tick: [10],
};

export function vibrate(name: HapticName): void {
  log.debug('cue.play', { haptic: name, stub: true });
}
