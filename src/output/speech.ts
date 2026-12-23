/**
 * Text-to-speech with the Web Speech API. Owner: Member 2 (looks after the speech core piece).
 *
 * What the rest of the app relies on:
 *  - speak() NEVER rejects and ALWAYS resolves: when the text has been spoken, or was interrupted,
 *    stopped, failed, timed out, or the browser has no speech. App.tsx's say() dispatches SPEECH_DONE
 *    in .finally() (DECISIONS.md → Shared contract changes, 2026-11-29).
 *  - A new speak() interrupts the current one by default ("A new tap interrupts current speech").
 *    { interrupt: false } queues it after the current one instead.
 *  - Long text is split into whole sentences of at most MAX_CHUNK_CHARS (Chrome stops one utterance after
 *    about 15 s). A sentence that is too long is split at a comma, else at a space.
 *  - Each piece has a watchdog: some Android voices never send 'end', and speech must not hang.
 *  - No speechSynthesis (old browser, some in-app WebViews): logged once, then every call resolves at
 *    once. App.tsx then shows captions even if they are turned off (speechSupported()), so the user
 *    is never left with no output. `?nospeech=1` in the URL acts the same, to test that on a phone.
 *  - Unlock: browsers allow speech only after a user gesture, and iOS Safari only inside the touch event
 *    itself. A capture-phase listener (userGesture.ts) speaks a silent utterance inside the first touch,
 *    and keeps trying on each touch until speech is confirmed. App.tsx also calls unlockSpeech().
 *  - Speech waits for a cue that is still playing (cues.ts, at most ~300 ms), so a chime and the first
 *    word never overlap.
 *  - Voice: the best English voice (pickVoice): the phone's own English locale, on-device voices first.
 *
 * Self-voicing (DECISIONS.md → Product: "Self-voicing app, screen reader OFF"): captions are aria-hidden
 * with no aria-live region, so a screen reader never reads them on top of this speech.
 *
 * Logs: speech.start / speech.end { reason } / speech.error, with lengths and counts, never the text.
 * Tests: speech.test.ts. Try it on /dev.html.
 */
import { log } from '../lib/logger';
import { msUntilCueEnds } from './cues';
import { onEveryUserGesture } from './userGesture';

export interface SpeakOptions {
  /** Stop whatever is currently being said first. Default true. false = speak after it. */
  interrupt?: boolean;
  /** 0.5 – 2.0. App.tsx passes settings.speechRate. Default DEFAULT_RATE. */
  rate?: number;
  /** 0 – 2. Default 1. */
  pitch?: number;
  /** 0 – 1. Default 1 (the phone's volume buttons do the rest). */
  volume?: number;
  /** voiceURI or name of a voice. Default: the best English voice (pickVoice). */
  voice?: string;
}

/** DECISIONS.md: "Speech rate default 1.1" (same as DEFAULT_SETTINGS.speechRate). */
export const DEFAULT_RATE = 1.1;
/** Longest piece handed to the browser at once: about 10 s at rate 1, well under Chrome's ~15 s cutoff. */
export const MAX_CHUNK_CHARS = 150;
/** Pause between cancel() and the next speak(): Chrome and Safari can drop an utterance queued right after a cancel. */
const CANCEL_SETTLE_MS = 60;
const START_GRACE_MS = 2000;

type EndReason = 'done' | 'interrupted' | 'stopped' | 'error';

interface Job {
  id: number;
  chunks: string[];
  /** Index of the chunk being spoken. */
  index: number;
  chars: number;
  interrupt: boolean;
  rate: number;
  pitch: number;
  volume: number;
  voice: SpeechSynthesisVoice | null;
  requestedVoice?: string;
  startedAt: number;
  settled: boolean;
  resolve: () => void;
  utterance: SpeechSynthesisUtterance | null;
  timer: ReturnType<typeof setTimeout> | null;
}

let onBlocked: ((blocked: boolean) => void) | undefined;
export function watchSpeechBlocked(notify: (blocked: boolean) => void) {
  onBlocked = notify;
  return () => {
    if (onBlocked === notify) onBlocked = undefined;
  };
}

let lastSpoken = '';
let nextId = 1;
let active: Job | null = null;
const queue: Job[] = [];
let lastCancelAt = -Infinity;
/** Speech has worked at least once (an utterance started or ended), so it is unlocked. */
let unlocked = false;
let unlockAttempt = 0;
let unsupportedLogged = false;
let voices: SpeechSynthesisVoice[] = [];
let voicesWatched = false;

/** `?nospeech=1` (read once, at load): behave as if the browser had no speech. For testing only. */
const turnedOffByUrl = (() => {
  try {
    const search = (globalThis as { location?: { search?: string } }).location?.search ?? '';
    return new URLSearchParams(search).get('nospeech') === '1';
  } catch {
    return false;
  }
})();

// ---------- Pure helpers (unit-tested) ----------

/**
 * Splits text into pieces for speech. Pieces are whole sentences, merged while they fit in `max`
 * characters (fewer gaps on Android); a sentence longer than `max` is split at a comma, else a space.
 */
export function splitIntoChunks(text: string, max = MAX_CHUNK_CHARS): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const pieces = splitSentences(clean).flatMap((s) => (s.length > max ? splitLong(s, max) : [s]));
  const chunks: string[] = [];
  for (const piece of pieces) {
    const last = chunks[chunks.length - 1];
    if (last !== undefined && last.length + 1 + piece.length <= max) {
      chunks[chunks.length - 1] = `${last} ${piece}`;
    } else {
      chunks.push(piece);
    }
  }
  return chunks;
}

/** "One. Two 2.5 m away! Three" → ["One.", "Two 2.5 m away!", "Three"]. Text has single spaces. */
function splitSentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (!'.!?'.includes(text[i])) continue;
    let end = i + 1;
    while (end < text.length && '.!?"\')]'.includes(text[end])) end++;
    // A sentence ends only at punctuation followed by a space or the end ("2.5" is not an end).
    if (end === text.length || text[end] === ' ') {
      out.push(text.slice(start, end).trim());
      start = end;
      i = end - 1;
    }
  }
  const rest = text.slice(start).trim();
  if (rest) out.push(rest);
  return out.filter(Boolean);
}

function splitLong(sentence: string, max: number): string[] {
  const parts: string[] = [];
  let rest = sentence;
  while (rest.length > max) {
    const head = rest.slice(0, max + 1);
    const pause = Math.max(head.lastIndexOf(', '), head.lastIndexOf('; '), head.lastIndexOf(': '));
    const space = head.lastIndexOf(' ');
    // Prefer a comma (kept with the first part), unless it is too near the start; else a space.
    const cut = pause > max / 3 ? pause + 1 : space > 0 ? space : max;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

/** The phone's language if it is English (e.g. "en-GB"), else "en-US". */
function englishLocale(): string {
  const lang = (globalThis as { navigator?: { language?: string } }).navigator?.language ?? '';
  return /^en([-_]|$)/i.test(lang) ? lang.replace('_', '-') : 'en-US';
}

/**
 * The voice to speak with: the requested one if it exists, else the best English voice.
 * On-device voices first (work offline, start faster, avoid the network voices' 15 s cutoff),
 * then the phone's own English locale, then the browser default. null = let the browser choose.
 */
export function pickVoice(
  list: readonly SpeechSynthesisVoice[],
  requested?: string,
  locale = englishLocale(),
): SpeechSynthesisVoice | null {
  if (requested) {
    const v = list.find((x) => x.voiceURI === requested || x.name === requested);
    if (v) return v;
  }
  const norm = (lang: string) => lang.replace('_', '-').toLowerCase();
  const english = list.filter((v) => /^en([-_]|$)/i.test(v.lang));
  if (english.length === 0) return null;
  const want = norm(locale);
  const score = (v: SpeechSynthesisVoice) =>
    (v.localService ? 4 : 0) + (norm(v.lang) === want ? 2 : 0) + (v.default ? 1 : 0);
  return english.reduce((best, v) => (score(v) > score(best) ? v : best));
}

/** How long to wait for a piece to end before moving on: half of normal speaking speed, plus start-up. */
function watchdogMs(text: string, rate: number): number {
  return 3000 + Math.round((text.length * 1000) / (7.5 * rate));
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const finiteOr = (v: number | undefined, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

// ---------- Browser access ----------

function getSynth(): SpeechSynthesis | null {
  if (turnedOffByUrl) return null;
  const g = globalThis as { speechSynthesis?: SpeechSynthesis; SpeechSynthesisUtterance?: unknown };
  return g.speechSynthesis && typeof g.SpeechSynthesisUtterance === 'function'
    ? g.speechSynthesis
    : null;
}

function newUtterance(text: string): SpeechSynthesisUtterance {
  return new globalThis.SpeechSynthesisUtterance(text);
}

/** Voices load asynchronously in Chrome (voiceschanged). Never wait for them: until then, lang decides. */
function watchVoices(synth: SpeechSynthesis): void {
  const read = () => {
    try {
      voices = synth.getVoices() ?? [];
    } catch {
      voices = [];
    }
  };
  read();
  if (voicesWatched) return;
  voicesWatched = true;
  if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', read);
  // Fallback if voiceschanged never fires (some Android WebViews): look again a few times.
  for (const ms of [250, 1000, 3000]) {
    setTimeout(() => {
      if (voices.length === 0) read();
    }, ms);
  }
}

// ---------- The queue ----------

export function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  onBlocked?.(false);
  lastSpoken = text;
  const interrupt = opts.interrupt ?? true;
  const synth = getSynth();
  if (!synth) {
    if (!unsupportedLogged) {
      unsupportedLogged = true;
      log.warn('speech.error', { reason: 'unsupported', byUrl: turnedOffByUrl });
    }
    log.debug('speech.end', { reason: 'unsupported', chars: text.length });
    return Promise.resolve();
  }
  if (interrupt) cancelAll('interrupted');
  const chunks = splitIntoChunks(text);
  if (chunks.length === 0) return Promise.resolve();
  watchVoices(synth);

  return new Promise<void>((resolve) => {
    queue.push({
      id: nextId++,
      chunks,
      index: 0,
      chars: text.length,
      interrupt,
      rate: clamp(finiteOr(opts.rate, DEFAULT_RATE), 0.5, 2),
      pitch: clamp(finiteOr(opts.pitch, 1), 0, 2),
      volume: clamp(finiteOr(opts.volume, 1), 0, 1),
      voice: null,
      requestedVoice: opts.voice,
      startedAt: 0,
      settled: false,
      resolve,
      utterance: null,
      timer: null,
    });
    if (!active) startNext();
  });
}

function startNext(): void {
  const job = queue.shift();
  if (!job) return;
  active = job;
  job.startedAt = Date.now();
  job.voice = pickVoice(voices, job.requestedVoice);
  log.info('speech.start', {
    id: job.id,
    chars: job.chars,
    chunks: job.chunks.length,
    interrupt: job.interrupt,
    rate: job.rate,
    voice: job.voice?.name ?? null,
  });
  const wait = Math.max(msUntilCueEnds(), lastCancelAt + CANCEL_SETTLE_MS - Date.now(), 0);
  if (wait > 0) job.timer = setTimeout(() => speakChunk(job), wait);
  else speakChunk(job);
}

function speakChunk(job: Job, retry = false): void {
  job.timer = null;
  if (job.settled || active !== job) return;
  const synth = getSynth();
  if (!synth) return endJob(job, 'error');

  const text = job.chunks[job.index];
  const u = newUtterance(text);
  u.lang = job.voice?.lang ?? englishLocale();
  if (job.voice) u.voice = job.voice;
  u.rate = job.rate;
  u.pitch = job.pitch;
  u.volume = job.volume;
  let started = false;
  u.onstart = () => {
    if (job.utterance !== u) return;
    started = true;
    unlocked = true;
  };
  u.onend = () => {
    if (job.utterance !== u) return;
    unlocked = true;
    nextChunk(job);
  };
  u.onerror = (e: SpeechSynthesisErrorEvent) => {
    if (job.utterance === u) chunkFailed(job, e.error);
  };
  job.utterance = u;
  // Some engines omit start events during normal playback. Only retry when the
  // engine also reports silence. Never replay a chunk that actually started.
  job.timer = setTimeout(() => {
    if (job.utterance !== u) return;
    if (!started && !synth.speaking) {
      resetStalledSpeech(job, synth, 'no start event');
      if (retry || (typeof document !== 'undefined' && document.hidden))
        return endJob(job, 'error');
      job.voice = null; // give the browser's default voice one attempt
      job.timer = setTimeout(() => speakChunk(job, true), CANCEL_SETTLE_MS);
      return;
    }
    job.timer = setTimeout(
      () => {
        if (job.utterance !== u) return;
        resetStalledSpeech(job, synth, 'no end event');
        endJob(job, 'error');
      },
      watchdogMs(text, job.rate) - START_GRACE_MS,
    );
  }, START_GRACE_MS);

  try {
    if (synth.paused) synth.resume(); // Chrome can get stuck paused after the tab was hidden
    synth.speak(u);
  } catch (err) {
    log.error('speech.error', {
      id: job.id,
      reason: 'speak threw',
      message: (err as Error).message,
    });
    endJob(job, 'error');
  }
}

function resetStalledSpeech(job: Job, synth: SpeechSynthesis, reason: string) {
  log.warn('speech.error', { id: job.id, reason, chunk: job.index });
  job.utterance = null; // cancel can synchronously notify the old utterance
  unlocked = false;
  try {
    synth.cancel();
  } catch {
    /* the browser may already have cleared it */
  }
  lastCancelAt = Date.now();
}

function nextChunk(job: Job): void {
  clearTimer(job);
  job.utterance = null;
  job.index += 1;
  if (job.index < job.chunks.length) speakChunk(job);
  else endJob(job, 'done');
}

function chunkFailed(job: Job, error: string): void {
  // 'interrupted' / 'canceled' come from cancel() (ours is filtered out above) or from the OS taking
  // the audio, e.g. a phone call. Not a failure of the app.
  if (error === 'interrupted' || error === 'canceled') return endJob(job, 'interrupted');
  // 'not-allowed' = speech is still locked (no touch yet): expected, so only a warning.
  const data = { id: job.id, error, chunk: job.index, chunks: job.chunks.length };
  if (error === 'not-allowed') log.warn('speech.error', data);
  else log.error('speech.error', data);
  endJob(job, 'error');
}

/** Ends the job being spoken and starts the next queued one. */
function endJob(job: Job, reason: EndReason): void {
  if (reason !== 'done') {
    unlocked = false;
    onBlocked?.(true);
  }
  settle(job, reason);
  if (!active) startNext();
}

/** Resolves a job's promise exactly once and logs why it ended. */
function settle(job: Job, reason: EndReason): void {
  if (job.settled) return;
  job.settled = true;
  clearTimer(job);
  job.utterance = null;
  if (active === job) active = null;
  log.info('speech.end', {
    id: job.id,
    reason,
    ms: job.startedAt ? Date.now() - job.startedAt : 0,
    chunks: job.chunks.length,
    spoken: Math.min(job.index, job.chunks.length),
  });
  job.resolve();
}

function clearTimer(job: Job): void {
  if (job.timer !== null) clearTimeout(job.timer);
  job.timer = null;
}

/** Ends the current and all queued speech. Their promises resolve. */
function cancelAll(reason: 'interrupted' | 'stopped'): void {
  unlockAttempt++;
  const jobs = [...(active ? [active] : []), ...queue];
  queue.length = 0;
  // Settle first: the browser's 'interrupted' error for the cancelled utterance is then ignored.
  for (const job of jobs) settle(job, reason);
  const synth = getSynth();
  if (synth && (jobs.length > 0 || synth.speaking || synth.pending)) {
    try {
      synth.cancel();
    } catch {
      /* nothing to cancel */
    }
    lastCancelAt = Date.now();
  }
}

/** The recording session may have paused speech or invalidated its previous unlock.
 * Resume now and allow the next genuine gesture to unlock it again if needed. */
export function restoreSpeechAfterMic(): void {
  unlocked = false;
  unlockAttempt++;
  const synth = getSynth();
  if (synth?.paused) {
    try {
      synth.resume();
    } catch {
      log.warn('speech.error', { reason: 'resume after microphone failed' });
    }
  }
}

export function stopSpeaking(): void {
  cancelAll('stopped');
}

/**
 * False if this browser can't speak (or `?nospeech=1`). App.tsx then shows captions even when they are
 * turned off: they are the only output left. (Cues and vibration don't depend on speech.)
 */
export function speechSupported(): boolean {
  return getSynth() !== null;
}

/** True while something is being said or waiting to be said. */
export function isSpeaking(): boolean {
  return active !== null || queue.length > 0;
}

/** The last thing spoken, for "repeat last" (long-press). */
export function getLastSpoken(): string {
  return lastSpoken;
}

/**
 * Call from a user tap (iOS only allows speech that starts inside a gesture). Speaks a silent utterance.
 * Also runs automatically on every touch (userGesture.ts) until speech is confirmed to work; cheap after that.
 */
export function unlockSpeech(): void {
  const synth = getSynth();
  if (!synth) return;
  if (synth.paused) {
    try {
      synth.resume();
    } catch {
      unlocked = false;
    }
  }
  if (unlocked) return;
  watchVoices(synth);
  if (active) return; // real speech is already on its way; its events confirm the unlock
  try {
    const u = newUtterance('');
    u.volume = 0;
    const attempt = ++unlockAttempt;
    u.onstart = u.onend = () => {
      if (attempt === unlockAttempt) unlocked = true;
    };
    synth.speak(u);
  } catch {
    /* try again on the next touch */
  }
}

/** For the /dev.html test bench. */
export function speechInfo() {
  const synth = getSynth();
  if (synth) watchVoices(synth);
  const v = pickVoice(voices);
  return {
    supported: synth !== null,
    turnedOffByUrl,
    unlocked,
    voicesLoaded: voices.length,
    voice: v
      ? `${v.name} (${v.lang}${v.localService ? ', on device' : ', network'})`
      : 'browser default',
    speaking: isSpeaking(),
  };
}

onEveryUserGesture((event) => {
  // A real announcement in this button's click handler must be the first utterance.
  // A silent unlock just before it can force a delayed cancel-and-restart.
  if (event.target instanceof Element && event.target.closest('[data-spoken-start]')) return;
  unlockSpeech();
});
