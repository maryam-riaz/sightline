/**
 * Short non-speech sounds ("earcons"), synthesised with the Web Audio API: no audio files.
 * Sound engine: Member 2 (core). Cue design (the TONES table): Member 1 (capture/thinking/success),
 * Member 2 (modeChange/error), Member 3 (settings).
 *
 *  - One shared AudioContext. Browsers start it suspended. It is created and resumed inside the user's
 *    touch (capture-phase listener in userGesture.ts), and by unlockAudio() on App.tsx's first action.
 *  - Every cue is under 300 ms and quiet next to speech. speech.ts waits for a playing cue to end
 *    (msUntilCueEnds), so a chime never talks over the first word.
 *  - "Sound cues: off" in settings silences every cue, the thinking tick too. App.tsx connects the
 *    live setting with bindCueSetting().
 *  - The thinking tick repeats until stopThinking(), playCue('success') or playCue('error'), and stops by
 *    itself after THINKING_MAX_MS, so a missed stop can never tick forever. It skips ticks while speech plays.
 *  - A cue that can't play right now (audio still locked, or suspended by the phone) is skipped, never
 *    saved up to play later at the wrong moment.
 *
 * Tests: cues.test.ts. Try every cue on /dev.html.
 */
import { CONFIG } from '../../shared/config';
import type { CueName } from '../../shared/events';
import { log } from '../lib/logger';
import { onEveryUserGesture } from './userGesture';

export interface Tone {
  /** Start, in seconds after the cue begins. */
  at: number;
  /** Length in seconds. */
  dur: number;
  /** Frequency in Hz. `to` glides to a second frequency (lower = a falling tone). */
  freq: number;
  to?: number;
  wave?: OscillatorType;
  /** Peak level 0–1, before MASTER_VOLUME. Default DEFAULT_LEVEL. */
  level?: number;
}

/**
 * The sound of every cue. Each must be recognisable with eyes closed, different from the others and from
 * speech, and shorter than 300 ms. Phone speakers barely play anything below ~300 Hz, so even the
 * "low" error tone uses a sawtooth (rich in higher harmonics) to stay audible.
 */
export const TONES: Record<CueName, readonly Tone[]> = {
  /** Short high click: the photo is taken. */
  capture: [{ at: 0, dur: 0.035, freq: 2000, wave: 'square', level: 0.12 }],
  /** Soft tick, repeated while waiting for the answer. */
  thinking: [{ at: 0, dur: 0.04, freq: 880, level: 0.12 }],
  /** Two rising notes: the answer is ready. */
  success: [
    { at: 0, dur: 0.12, freq: 660 },
    { at: 0.12, dur: 0.16, freq: 990 },
  ],
  /** Low falling buzz: something went wrong. */
  error: [{ at: 0, dur: 0.28, freq: 392, to: 196, wave: 'sawtooth', level: 0.15 }],
  /** Single mid tone: the mode changed. */
  modeChange: [{ at: 0, dur: 0.14, freq: 520, wave: 'triangle', level: 0.3 }],
  /** Gentle overlapping chime: settings opened or closed. */
  settings: [
    { at: 0, dur: 0.16, freq: 784, level: 0.2 },
    { at: 0.07, dur: 0.18, freq: 1175, level: 0.15 },
  ],
};

/** Overall cue volume (0–1). Speech plays at full volume, so cues stay clearly quieter. */
export const MASTER_VOLUME = 0.6;
const DEFAULT_LEVEL = 0.25;
const ATTACK_S = 0.005;
/** Time between thinking ticks. */
export const THINKING_INTERVAL_MS = 650;
/** The thinking tick stops by itself after this long, even if nobody calls stopThinking(). */
export const THINKING_MAX_MS = CONFIG.REQUEST_TIMEOUT_MS + 20_000;

/** How long a cue lasts, in ms. */
export function cueDurationMs(name: CueName): number {
  return Math.round(Math.max(...TONES[name].map((t) => t.at + t.dur)) * 1000);
}

type AudioContextCtor = new () => AudioContext;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let primed = false;
// A resume promise can stay pending across an interruption. Let a later touch
// recover without issuing separate requests for pointerup, touchend and click.
let resumeAttempt: { context: AudioContext; at: number; gesture: boolean } | null = null;
let clockSample: { at: number; time: number } | null = null;
const RECOVERY_MS = 1500;
/** When a user gesture last asked a suspended context to resume. Sounds may be scheduled just after. */
let gestureResumeAt = -Infinity;
let unsupportedLogged = false;
let isOn: () => boolean = () => true;
/** Date.now() at which the last scheduled cue ends. */
let cueEndsAt = 0;
let thinking: {
  startedAt: number;
  interval: ReturnType<typeof setInterval>;
  safety: ReturnType<typeof setTimeout>;
} | null = null;

/** App.tsx connects the live "Sound cues" setting here. Default: on. */
export function bindCueSetting(check: () => boolean): void {
  isOn = check;
}

function soundsOn(): boolean {
  try {
    return isOn();
  } catch {
    return true;
  }
}

function audioContextClass(): AudioContextCtor | null {
  const g = globalThis as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

// Keep Web Audio out of microphone capture and the first spoken response.
// Recreate it from a real gesture, never from the recognition callback.
let cuePhase: 'ready' | 'recording' | 'awaiting-touch' = 'ready';

export function beginMicCuesPause() {
  cuePhase = 'recording';
  stopThinking();
  releaseContext();
}

export function endMicCuesPause() {
  cuePhase = 'awaiting-touch';
}

function releaseContext() {
  const old = ctx;
  ctx = null;
  master = null;
  primed = false;
  gestureResumeAt = -Infinity;
  cueEndsAt = 0;
  resumeAttempt = null;
  clockSample = null;
  if (old && old.state !== 'closed') void old.close().catch(() => {});
}

function getContext(): AudioContext | null {
  if (ctx?.state === 'closed') releaseContext();
  if (ctx) return ctx;
  const AC = audioContextClass();
  if (!AC) {
    if (!unsupportedLogged) {
      unsupportedLogged = true;
      log.warn('cue.play', { unsupported: true });
    }
    return null;
  }
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = MASTER_VOLUME;
    master.connect(ctx.destination);
  } catch (e) {
    log.warn('cue.play', { unsupported: true, message: (e as Error).message });
    ctx = null;
    master = null;
  }
  return ctx;
}

async function tryResume(c: AudioContext, gesture = false): Promise<void> {
  if (
    resumeAttempt?.context === c &&
    (!gesture || resumeAttempt.gesture) &&
    Date.now() - resumeAttempt.at < RECOVERY_MS
  )
    return;
  const attempt = { context: c, at: Date.now(), gesture };
  resumeAttempt = attempt;
  try {
    await c.resume();
  } catch {
    log.debug('cue.play', { resume: 'failed', state: c.state });
  } finally {
    if (resumeAttempt === attempt) resumeAttempt = null;
  }
}

/** True if a sound scheduled now will be heard now. */
function ready(c: AudioContext): boolean {
  if (c.state === 'running') return true;
  // Chrome can resume outside a touch once the page has been tapped. The sound plays only if a
  // touch just asked to resume (it is about to run); otherwise it is skipped, not saved for later.
  void tryResume(c);
  return Date.now() - gestureResumeAt < 1000;
}

function schedule(c: AudioContext, out: AudioNode, tones: readonly Tone[]): void {
  const t0 = c.currentTime + 0.01;
  for (const t of tones) {
    const osc = c.createOscillator();
    const env = c.createGain();
    const start = t0 + t.at;
    const end = start + t.dur;
    osc.type = t.wave ?? 'sine';
    osc.frequency.setValueAtTime(t.freq, start);
    if (t.to) osc.frequency.exponentialRampToValueAtTime(t.to, end);
    // Short fade in and out: no clicks at the edges.
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(t.level ?? DEFAULT_LEVEL, start + ATTACK_S);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(env);
    env.connect(out);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
    osc.start(start);
    osc.stop(end + 0.01);
  }
}

/** Plays a cue now. Returns false if it could not (no Web Audio, locked, suspended). */
function sound(name: CueName): boolean {
  if (cuePhase !== 'ready') return false;
  const c = getContext();
  if (!c || !master) return false;
  if (!ready(c)) {
    log.debug('cue.play', { name, skipped: c.state });
    return false;
  }
  try {
    schedule(c, master, TONES[name]);
  } catch (e) {
    log.warn('cue.play', { name, message: (e as Error).message });
    return false;
  }
  cueEndsAt = Math.max(cueEndsAt, Date.now() + 10 + cueDurationMs(name));
  return true;
}

export function playCue(name: CueName): void {
  // A result always ends the waiting tick, even with sounds off.
  if (name === 'success' || name === 'error') endThinking('result');
  if (!soundsOn()) {
    log.debug('cue.play', { name, muted: true });
    return;
  }
  if (sound(name)) log.debug('cue.play', { name });
}

/** Starts the soft repeating tick while waiting for the answer. Safe to call twice (restarts). */
export function startThinking(): void {
  endThinking(null);
  thinking = {
    startedAt: Date.now(),
    interval: setInterval(tickThinking, THINKING_INTERVAL_MS),
    safety: setTimeout(() => endThinking('safety limit'), THINKING_MAX_MS),
  };
  log.debug('cue.play', { name: 'thinking', loop: 'start' });
}

export function stopThinking(): void {
  endThinking('stopped');
}

/** True while the thinking tick is running. */
export function isThinking(): boolean {
  return thinking !== null;
}

function tickThinking(): void {
  // Never tick over speech (e.g. a mode name spoken while waiting).
  if (!soundsOn() || speechIsPlaying()) return;
  sound('thinking');
}

function endThinking(reason: string | null): void {
  if (!thinking) return;
  clearInterval(thinking.interval);
  clearTimeout(thinking.safety);
  const ms = Date.now() - thinking.startedAt;
  thinking = null;
  if (!reason) return;
  const data = { name: 'thinking', loop: 'stop', reason, ms };
  // Hitting the safety limit means a stopThinking() call is missing somewhere: worth a warning.
  if (reason === 'safety limit') log.warn('cue.play', data);
  else log.debug('cue.play', data);
}

function speechIsPlaying(): boolean {
  const synth = (globalThis as { speechSynthesis?: { speaking?: boolean } }).speechSynthesis;
  return synth?.speaking === true;
}

/** Milliseconds until the cue that is playing now ends (0 if none). speech.ts waits this long. */
export function msUntilCueEnds(): number {
  return Math.max(0, cueEndsAt - Date.now());
}

/**
 * Call from a user gesture: browsers block audio until one. Creates the AudioContext inside the gesture
 * and resumes it. Also runs automatically on every touch (userGesture.ts); cheap once audio runs.
 */
export function unlockAudio(): void {
  if (cuePhase === 'recording') return;
  cuePhase = 'ready';
  const now = Date.now();
  if (ctx && (ctx.state === 'running' || resumeAttempt?.gesture)) {
    const frozen =
      ctx.state === 'running' &&
      clockSample &&
      ctx.currentTime === clockSample.time &&
      now - clockSample.at >= RECOVERY_MS;
    const stuck =
      ctx.state !== 'running' && resumeAttempt?.gesture && now - resumeAttempt.at >= RECOVERY_MS;
    if (frozen || stuck) {
      log.warn('cue.play', {
        recovery: frozen ? 'clock stalled' : 'resume stalled',
        state: ctx.state,
      });
      releaseContext();
    }
  }
  const c = getContext();
  if (!c) return;
  if (c.state !== 'running') {
    clockSample = null;
    primed = false;
    gestureResumeAt = now;
    void tryResume(c, true);
  } else if (!clockSample || c.currentTime !== clockSample.time) {
    clockSample = { at: now, time: c.currentTime };
  }
  // Older iOS Safari: playing one silent sample inside the touch fully unlocks Web Audio.
  if (!primed) {
    try {
      const src = c.createBufferSource();
      src.buffer = c.createBuffer(1, 1, 22050);
      src.connect(c.destination);
      src.start(0);
      primed = true;
    } catch {
      /* not needed on most browsers */
    }
  }
}

/** For the /dev.html test bench. */
export function cueInfo() {
  return {
    supported: audioContextClass() !== null,
    state: ctx?.state ?? 'not created yet',
    soundCues: soundsOn() ? 'on' : 'off',
    thinking: isThinking(),
  };
}

onEveryUserGesture(unlockAudio);
