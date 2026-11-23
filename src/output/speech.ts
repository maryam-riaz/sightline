/**
 * Text-to-speech. Owner: Member 2 (looks after the speech core piece).
 *
 * STATUS: STUB. It only logs, so the rest of the app can be built today.
 * Replace the bodies; keep the signatures (others already call them).
 *
 * TODO (Member 2):
 *  [ ] speak() with window.speechSynthesis + SpeechSynthesisUtterance
 *  [ ] opts.interrupt (default true): cancel current speech before speaking
 *  [ ] rate from settings (default 1.1), pick an English voice if available
 *  [ ] resolve the promise on utterance 'end'; reject/log on 'error'
 *  [ ] iOS: speech must start inside a user gesture. The first tap should call unlockSpeech()
 *  [ ] log speech.start / speech.end / speech.error (with text length, not the full text)
 *  [ ] Chrome bug: long utterances stop after ~15 s. Split text into sentences.
 */
import { log } from '../lib/logger';

export interface SpeakOptions {
  /** Stop whatever is currently being said first. Default true. */
  interrupt?: boolean;
  /** 0.5 – 2.0. Default comes from settings. */
  rate?: number;
}

let lastSpoken = '';

export async function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  lastSpoken = text;
  log.info('speech.start', { chars: text.length, interrupt: opts.interrupt ?? true, stub: true });
  // STUB: pretend speaking takes ~50 ms per word.
  await new Promise((r) => setTimeout(r, Math.min(3000, text.split(' ').length * 50)));
  log.info('speech.end', { stub: true });
}

export function stopSpeaking(): void {
  log.debug('speech.end', { reason: 'stopped', stub: true });
}

export function isSpeaking(): boolean {
  return false;
}

/** The last thing spoken, for "repeat last" (long-press). */
export function getLastSpoken(): string {
  return lastSpoken;
}

/** Call from the very first user tap (iOS requires speech to start in a gesture). */
export function unlockSpeech(): void {
  // TODO (Member 2): speak an empty utterance here.
}
