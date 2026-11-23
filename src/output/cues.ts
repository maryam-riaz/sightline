/**
 * Short non-speech sounds ("earcons"). Sound engine: Member 2 (core). Cue design: Member 1 (capture/thinking/success),
 * Member 2 (modeChange/error), Member 3 (settings).
 *
 * STATUS: STUB (logs only).
 *
 * TODO (Member 2 engine; each owner tunes their own cues):
 *  [ ] one shared AudioContext, created/resumed on first user gesture
 *  [ ] synthesize each cue with an OscillatorNode + GainNode (no audio files needed):
 *        capture    short high click
 *        thinking   soft tick every ~600 ms until stopThinking()
 *        success    two rising tones
 *        error      low double buzz
 *        modeChange single mid tone
 *        settings   gentle chime
 *  [ ] cues must be clearly different from each other AND from speech (test with eyes closed)
 *  [ ] respect settings.soundCues (off = silent)
 *  [ ] stretch: StereoPannerNode to play cues left/right (spatial audio)
 */
import type { CueName } from '../../shared/events';
import { log } from '../lib/logger';

export function playCue(name: CueName): void {
  log.debug('cue.play', { name, stub: true });
}

export function startThinking(): void {
  log.debug('cue.play', { name: 'thinking', loop: 'start', stub: true });
}

export function stopThinking(): void {
  log.debug('cue.play', { name: 'thinking', loop: 'stop', stub: true });
}

/** Call from the first user tap; browsers block audio until a gesture. */
export function unlockAudio(): void {
  // TODO (Member 2): create/resume the AudioContext here.
}
