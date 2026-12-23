import { setAudioMode } from '../output/audioSession';
/**
 * English voice commands: one short push-to-talk session → one command. Owner: Member 3.
 * Commands do what a gesture or menu item already does, so nothing depends on the microphone.
 * What was said is never logged or stored.
 */
import type { Mode } from '../../shared/schemas';
import type { FeatureId } from '../features/types';

export type VoiceCommand =
  | { type: 'find'; target: string }
  | { type: 'open'; feature: FeatureId }
  | { type: 'mode'; mode: Mode }
  | { type: 'photo' | 'repeat' | 'cancel' | 'settings' };

const FEATURE_WORDS: readonly [RegExp, FeatureId][] = [
  [/^(shopping|shop)$/, 'shopping'],
  [/^(compare|compare products|comparison)$/, 'compare'],
  [/^(find|find an object)$/, 'find'],
  [/^(appliance|appliances|appliance panel)$/, 'appliance'],
  [/^(clothing|clothes)$/, 'clothing'],
  [/^(labels|label|personal labels|my labels)$/, 'labels'],
  [/^(menu|modes|all modes|modes menu)$/, 'menu'],
];

/** Null when it isn't clearly one of our commands: the app then asks again and changes nothing. */
export function parseCommand(spoken: string): VoiceCommand | null {
  const text = spoken
    .toLowerCase()
    .replace(/[.,!?]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^(please|sightline) /, '')
    .replace(/ please$/, '')
    .trim();

  if (/^(take (a |the )?(photo|picture)|scan|capture)$/.test(text)) return { type: 'photo' };
  if (/^(repeat|say (that|it) again|again)$/.test(text)) return { type: 'repeat' };
  if (/^(cancel|stop|go back|back|close)$/.test(text)) return { type: 'cancel' };

  const name = text.replace(/^(open|go to|start|switch to) /, '').replace(/ mode$/, '');
  if (name === 'settings') return { type: 'settings' };
  if (name === 'describe' || name === 'read') return { type: 'mode', mode: name };
  const feature = FEATURE_WORDS.find(([words]) => words.test(name));
  if (feature) return { type: 'open', feature: feature[1] };

  const target = /^(?:find|look for|where (?:is|are)) (?:(?:my|the|a|an) )?(.+)$/.exec(text)?.[1];
  return target && target.length <= 80 ? { type: 'find', target } : null;
}

/** A spoken name as it was heard, without the full stop some phones add. */
export function parseName(spoken: string): string | null {
  return (
    spoken
      .replace(/\s+/g, ' ')
      .replace(/[.,!?]+$/, '')
      .trim() || null
  );
}

export type ListenResult<T> =
  | { kind: 'heard'; value: T }
  | { kind: 'unclear' | 'silent' | 'denied' | 'offline' | 'failed' | 'cancelled' };

/** The part of the browser's SpeechRecognition we use (TypeScript has no type for it). */
interface Recognition {
  lang: string;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop?(): void;
  abort(): void;
}
type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | undefined {
  const w = window as unknown as Record<string, RecognitionClass | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}
export const voiceSupported = () => !!recognitionClass();

const LISTEN_MS = 8000;
// Recognition can deliver a result while it still owns the microphone.
const END_TIMEOUT_MS = 1500;
const OUTPUT_SETTLE_MS = 200;

/** Listen once, for whatever `parse` accepts. `done` is called exactly once; anything the browser reports later is ignored. */
export function listen<T>(
  parse: (spoken: string) => T | null,
  done: (result: ListenResult<T>) => void,
): { cancel: () => void } {
  let recognition: Recognition;
  try {
    const Recognizer = recognitionClass();
    if (!Recognizer) throw new Error('Speech recognition unavailable');
    recognition = new Recognizer();
  } catch {
    // Always finish asynchronously so the caller can register the session first.
    let cancelled = false;
    setTimeout(() => done({ kind: cancelled ? 'cancelled' : 'failed' }), 0);
    return {
      cancel: () => {
        cancelled = true;
      },
    };
  }
  let pending: ListenResult<T> | undefined;
  let ended = false;
  let delivered = false;
  let timer = setTimeout(() => finish({ kind: 'silent' }), LISTEN_MS);

  function release() {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    // The browser may still be using the recording route when recognition ends.
    setAudioMode('playback');
    // Give the device a moment to switch from recording back to playback.
    timer = setTimeout(() => {
      delivered = true;
      done(pending ?? { kind: 'silent' });
    }, OUTPUT_SETTLE_MS);
  }

  function finish(result: ListenResult<T>) {
    if (pending || ended) return;
    pending = result;
    clearTimeout(timer);
    // A final result can precede microphone shutdown. Stop normally first.
    // Reserve abort for cancellation, errors or an engine that never closes.
    timer = setTimeout(() => {
      try {
        recognition.abort();
      } catch {
        /* already stopped */
      }
      release();
    }, END_TIMEOUT_MS);
    try {
      if ((result.kind === 'heard' || result.kind === 'unclear') && recognition.stop)
        recognition.stop();
      else recognition.abort();
    } catch {
      release();
    }
  }

  recognition.lang = 'en-US';
  recognition.maxAlternatives = 3;
  recognition.onresult = (event) => {
    for (const { transcript } of Array.from(event.results[0] ?? [])) {
      const value = parse(transcript);
      if (value !== null) return finish({ kind: 'heard', value });
    }
    finish({ kind: 'unclear' });
  };
  recognition.onerror = ({ error }) =>
    finish({
      kind:
        error === 'not-allowed' || error === 'service-not-allowed' || error === 'audio-capture'
          ? 'denied'
          : error === 'no-speech'
            ? 'silent'
            : error === 'network'
              ? 'offline'
              : 'failed',
    });
  recognition.onend = release;
  try {
    setAudioMode('auto');
    recognition.start();
  } catch {
    pending = { kind: 'failed' };
    release();
  }
  return {
    cancel: () => {
      if (delivered) return;
      if (ended || pending) pending = { kind: 'cancelled' };
      else finish({ kind: 'cancelled' });
    },
  };
}

export const VOICE_NOTICE =
  "Voice commands use your browser's speech service, which may send your voice over the internet. " +
  'Sightline does not keep it.';
export const VOICE_HELP = 'Try: Find keys. Open Shopping. Take photo. Repeat. Or Cancel.';
export const VOICE_UNSUPPORTED =
  'Voice commands do not work in this browser. You can do everything with gestures.';
type Problem = Exclude<ListenResult<unknown>['kind'], 'heard'>;
export const VOICE_PROBLEMS: Record<Problem, string> = {
  unclear: `I didn't understand that. Nothing changed. ${VOICE_HELP}`,
  silent: `I didn't hear a command. ${VOICE_HELP}`,
  denied: 'The microphone is blocked. You can allow it in the browser settings, or use gestures.',
  offline: 'Voice needs an internet connection. Please use gestures for now.',
  failed: 'Voice did not work this time. Try again, or use gestures.',
  cancelled: 'Voice cancelled.',
};
/** The same problems while saying a name, where a list of commands would only confuse. */
export const NAME_PROBLEMS: Record<Problem, string> = {
  ...VOICE_PROBLEMS,
  unclear: "I didn't catch that.",
  silent: "I didn't hear a name.",
  denied: 'The microphone is blocked.',
  offline: 'Voice needs an internet connection.',
  failed: 'Voice did not work this time.',
};
