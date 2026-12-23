import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Stand-in for the browser's SpeechSynthesisUtterance. */
class FakeUtterance {
  lang = '';
  voice: unknown = null;
  rate = 1;
  pitch = 1;
  volume = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  constructor(public text: string) {}
}

/** Stand-in for window.speechSynthesis. The test plays the browser: end(), fail(). */
function fakeSynth(voices: Partial<SpeechSynthesisVoice>[] = []) {
  const spoken: FakeUtterance[] = [];
  const finished = new Set<FakeUtterance>();
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    speak: vi.fn((u: FakeUtterance) => {
      spoken.push(u);
      synth.speaking = true;
    }),
    // Like Chrome: cancelling reports 'interrupted' on the utterance being spoken.
    cancel: vi.fn(() => {
      for (const u of spoken.filter((x) => !finished.has(x))) {
        finished.add(u);
        u.onerror?.({ error: 'interrupted' });
      }
      synth.speaking = false;
    }),
    resume: vi.fn(),
    getVoices: vi.fn(() => voices),
    addEventListener: vi.fn(),
  };
  /** Real (non-silent) utterances, in the order they were spoken. */
  const real = () => spoken.filter((u) => u.text !== '');
  return {
    synth,
    real,
    texts: () => real().map((u) => u.text),
    /** The browser finishes the latest real utterance. */
    end() {
      const u = real().at(-1)!;
      finished.add(u);
      synth.speaking = false;
      u.onstart?.();
      u.onend?.();
    },
    fail(error: string) {
      const u = real().at(-1)!;
      finished.add(u);
      synth.speaking = false;
      u.onerror?.({ error });
    },
  };
}

/** A fresh copy of speech.ts (its state is per module), with or without speech support. */
async function load(synth?: unknown) {
  vi.resetModules();
  if (synth) {
    vi.stubGlobal('speechSynthesis', synth);
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  }
  const speech = await import('./speech');
  const { getLogs, clearLogs } = await import('../lib/logger');
  clearLogs();
  return { ...speech, getLogs };
}

/** Lets pending promise callbacks run. */
async function settled(p: Promise<unknown>): Promise<boolean> {
  let done = false;
  void p.then(() => {
    done = true;
  });
  await Promise.resolve();
  await Promise.resolve();
  return done;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.doUnmock('./cues');
  vi.restoreAllMocks();
});

describe('splitIntoChunks', () => {
  it('returns nothing for blank text', async () => {
    const { splitIntoChunks } = await load();
    expect(splitIntoChunks('   \n ')).toEqual([]);
  });

  it('keeps short text in one piece and tidies whitespace', async () => {
    const { splitIntoChunks } = await load();
    expect(splitIntoChunks('A desk.\n  A laptop, ahead.')).toEqual(['A desk. A laptop, ahead.']);
  });

  it('cuts long text only between sentences, each piece within the limit', async () => {
    const { splitIntoChunks, MAX_CHUNK_CHARS } = await load();
    const sentence = 'This sentence is about sixty characters long, more or less.';
    const text = Array(8).fill(sentence).join(' ');
    const chunks = splitIntoChunks(text);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(MAX_CHUNK_CHARS);
      expect(c.endsWith('.')).toBe(true);
    }
    expect(chunks.join(' ')).toBe(text);
  });

  it('does not end a sentence at a decimal point', async () => {
    const { splitIntoChunks } = await load();
    expect(splitIntoChunks('The box is 2.5 metres away. Then a door.', 30)).toEqual([
      'The box is 2.5 metres away.',
      'Then a door.',
    ]);
  });

  it('splits a sentence that is too long at a comma, else at a space', async () => {
    const { splitIntoChunks } = await load();
    expect(splitIntoChunks('Milk, flour, sugar and two eggs mixed well', 20)).toEqual([
      'Milk, flour,',
      'sugar and two eggs',
      'mixed well',
    ]);
    expect(splitIntoChunks('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
  });
});

describe('pickVoice', () => {
  const v = (name: string, lang: string, localService = false, isDefault = false) =>
    ({ name, voiceURI: name, lang, localService, default: isDefault }) as SpeechSynthesisVoice;

  it('prefers an on-device voice in the phone’s English locale', async () => {
    const { pickVoice } = await load();
    const list = [
      v('Urdu', 'ur-PK', true, true),
      v('Net GB', 'en-GB'),
      v('Local US', 'en-US', true),
      v('Local GB', 'en-GB', true),
    ];
    expect(pickVoice(list, undefined, 'en-GB')?.name).toBe('Local GB');
    expect(pickVoice(list, undefined, 'en-US')?.name).toBe('Local US');
  });

  it('prefers on-device over the exact locale, and returns null with no English voice', async () => {
    const { pickVoice } = await load();
    expect(
      pickVoice([v('Net GB', 'en-GB'), v('Local US', 'en_US', true)], undefined, 'en-GB')?.name,
    ).toBe('Local US');
    expect(pickVoice([v('Urdu', 'ur-PK', true)], undefined, 'en-US')).toBeNull();
  });

  it('uses a requested voice when it exists', async () => {
    const { pickVoice } = await load();
    const list = [v('Local US', 'en-US', true), v('Net GB', 'en-GB')];
    expect(pickVoice(list, 'Net GB')?.name).toBe('Net GB');
    expect(pickVoice(list, 'Missing')?.name).toBe('Local US');
  });
});

describe('speak', () => {
  it('speaks each piece in order with the given rate, then resolves', async () => {
    const f = fakeSynth();
    const { speak, isSpeaking } = await load(f.synth);
    const long = Array(6)
      .fill('This sentence is about sixty characters long, more or less.')
      .join(' ');
    const p = speak(long, { rate: 1.3 });
    expect(f.real()).toHaveLength(1);
    expect(f.real()[0].rate).toBe(1.3);
    expect(f.real()[0].lang).toMatch(/^en/i);
    expect(isSpeaking()).toBe(true);

    f.end();
    expect(f.real()).toHaveLength(2);
    expect(await settled(p)).toBe(false);
    while (f.real().length < 3) f.end();
    f.end();
    expect(await settled(p)).toBe(true);
    expect(f.texts().join(' ')).toBe(long);
    expect(isSpeaking()).toBe(false);
  });

  it('a new message interrupts the current one, whose promise still resolves', async () => {
    const f = fakeSynth();
    const { speak, getLogs } = await load(f.synth);
    const first = speak('A long description.');
    const second = speak('No internet connection.');

    expect(await settled(first)).toBe(true);
    expect(f.synth.cancel).toHaveBeenCalledTimes(1);
    // The browser's 'interrupted' error for the cancelled utterance is not an app error.
    expect(getLogs().some((e) => e.event === 'speech.error')).toBe(false);

    vi.advanceTimersByTime(100); // short pause after cancel before speaking again
    expect(f.texts()).toEqual(['A long description.', 'No internet connection.']);
    f.end();
    expect(await settled(second)).toBe(true);
    const ends = getLogs()
      .filter((e) => e.event === 'speech.end')
      .map((e) => e.data?.reason);
    expect(ends).toEqual(['interrupted', 'done']);
  });

  it('interrupt: false waits for the current message', async () => {
    const f = fakeSynth();
    const { speak } = await load(f.synth);
    const first = speak('First.');
    const second = speak('Second.', { interrupt: false });
    expect(f.synth.cancel).not.toHaveBeenCalled();
    expect(f.texts()).toEqual(['First.']);
    f.end();
    expect(await settled(first)).toBe(true);
    expect(f.texts()).toEqual(['First.', 'Second.']);
    f.end();
    expect(await settled(second)).toBe(true);
  });

  it('stopSpeaking() ends current and queued speech; late browser events are ignored', async () => {
    const f = fakeSynth();
    const { speak, stopSpeaking, isSpeaking } = await load(f.synth);
    const a = speak('One.');
    const b = speak('Two.', { interrupt: false });
    stopSpeaking();
    expect(await settled(a)).toBe(true);
    expect(await settled(b)).toBe(true);
    expect(isSpeaking()).toBe(false);
    f.real()[0].onend?.(); // a late 'end' from the cancelled utterance
    expect(f.texts()).toEqual(['One.']);
  });

  it('waits for a playing cue before the first word', async () => {
    vi.doMock('./cues', () => ({ msUntilCueEnds: () => 200 }));
    const f = fakeSynth();
    const { speak } = await load(f.synth);
    void speak('Answer ready.');
    expect(f.real()).toHaveLength(0);
    vi.advanceTimersByTime(200);
    expect(f.texts()).toEqual(['Answer ready.']);
  });

  it('never hangs: moves on when the browser sends no end event', async () => {
    const f = fakeSynth();
    const { speak, getLogs } = await load(f.synth);
    const p = speak('Short.');
    expect(await settled(p)).toBe(false);
    vi.advanceTimersByTime(30_000);
    expect(await settled(p)).toBe(true);
    expect(getLogs().find((e) => e.event === 'speech.error')?.data?.reason).toBe('no end event');
  });

  it('resolves and logs when the browser reports an error', async () => {
    const f = fakeSynth();
    const { speak, getLogs } = await load(f.synth);
    const p = speak('Hello.');
    f.fail('synthesis-failed');
    expect(await settled(p)).toBe(true);
    const err = getLogs().find((e) => e.event === 'speech.error');
    expect(err?.level).toBe('error');
    expect(err?.data?.error).toBe('synthesis-failed');
  });
});

describe('without speech support', () => {
  it('resolves at once, remembers the text for repeat, and logs the problem once', async () => {
    const { speak, getLastSpoken, isSpeaking, unlockSpeech, stopSpeaking, getLogs } = await load();
    expect(await settled(speak('Too dark.'))).toBe(true);
    expect(await settled(speak('Read mode.'))).toBe(true);
    expect(() => {
      unlockSpeech();
      stopSpeaking();
    }).not.toThrow();
    expect(getLastSpoken()).toBe('Read mode.');
    expect(isSpeaking()).toBe(false);
    const warnings = getLogs().filter(
      (e) => e.event === 'speech.error' && e.data?.reason === 'unsupported',
    );
    expect(warnings).toHaveLength(1);
  });

  it('speechSupported() tells App.tsx to show captions even if they are turned off', async () => {
    expect((await load()).speechSupported()).toBe(false);
    expect((await load(fakeSynth().synth)).speechSupported()).toBe(true);
  });

  it('?nospeech=1 acts as if the browser had no speech (to test the captions fallback)', async () => {
    vi.stubGlobal('location', { search: '?debug=1&nospeech=1' });
    const f = fakeSynth();
    const { speak, speechSupported, speechInfo } = await load(f.synth);
    expect(speechSupported()).toBe(false);
    expect(speechInfo().turnedOffByUrl).toBe(true);
    expect(await settled(speak('Read mode.'))).toBe(true);
    expect(f.synth.speak).not.toHaveBeenCalled();
  });
});

describe('unlocking speech', () => {
  it('speaks one silent utterance, and stops trying once speech is confirmed', async () => {
    const f = fakeSynth();
    const { unlockSpeech, speak } = await load(f.synth);
    unlockSpeech();
    const silent = f.synth.speak.mock.calls.map(([u]) => u).filter((u) => u.text === '');
    expect(silent).toHaveLength(1);
    expect(silent[0].volume).toBe(0);

    void speak('Hello.'); // cancels the silent utterance, then speaks after a short pause
    vi.advanceTimersByTime(100);
    f.end(); // speech works: unlocked
    unlockSpeech();
    expect(f.synth.speak.mock.calls.filter(([u]) => u.text === '')).toHaveLength(1);
  });

  it('listens for the first touch itself, before the gesture engine', async () => {
    const addEventListener = vi.fn();
    vi.stubGlobal('window', { addEventListener, location: { search: '' } });
    await load(fakeSynth().synth);
    const types = addEventListener.mock.calls.map(([type]) => type);
    expect(types).toEqual(expect.arrayContaining(['pointerup', 'touchend', 'click']));
    expect(addEventListener.mock.calls.every(([, , opts]) => opts?.capture === true)).toBe(true);
  });
});

describe('speech recovery', () => {
  it('recovers a dropped announcement after many normal messages', async () => {
    const f = fakeSynth();
    const { speak } = await load(f.synth);
    for (let i = 0; i < 50; i++) {
      const p = speak('Item ' + i);
      f.end();
      await p;
    }
    const p = speak('Keys on the left.');
    f.synth.speaking = false;
    vi.advanceTimersByTime(2500);
    expect(f.texts().slice(50)).toEqual(['Keys on the left.', 'Keys on the left.']);
    f.real()[50].onend?.();
    expect(await settled(p)).toBe(false);
    f.end();
    await p;
  });
  it('does not let a retry interrupt a newer message', async () => {
    const f = fakeSynth();
    const { speak } = await load(f.synth);
    const p = speak('First.');
    f.synth.speaking = false;
    vi.advanceTimersByTime(2000);
    const next = speak('Second.');
    vi.advanceTimersByTime(500);
    expect(f.texts()).toEqual(['First.', 'Second.']);
    f.end();
    await Promise.all([p, next]);
  });
  it('limits automatic retries, then lets the next gesture unlock speech', async () => {
    const f = fakeSynth();
    const { speak, unlockSpeech, getLogs } = await load(f.synth);
    const ok = speak('Working.');
    f.end();
    await ok;
    f.synth.speak.mockImplementation((u) => {
      void u;
      f.synth.speaking = false;
    });
    const lost = speak('Lost.');
    vi.advanceTimersByTime(10000);
    expect(await settled(lost)).toBe(true);
    expect(f.synth.speak).toHaveBeenCalledTimes(3);
    expect(
      getLogs()
        .filter((e) => e.event === 'speech.end')
        .at(-1)?.data?.reason,
    ).toBe('error');
    unlockSpeech();
    expect(f.synth.speak.mock.calls.at(-1)?.[0].text).toBe('');
  });
  it('ignores stale callbacks after a failure and re-arms gesture unlock', async () => {
    const f = fakeSynth();
    const { speak, unlockSpeech } = await load(f.synth);
    const p = speak('One.');
    f.end();
    await p;
    const next = speak('Two.');
    f.fail('not-allowed');
    await next;
    f.real()[0].onend?.();
    unlockSpeech();
    expect(f.synth.speak.mock.calls.at(-1)?.[0].text).toBe('');
  });
  it('does not repeat a message that actually started', async () => {
    const f = fakeSynth();
    const { speak } = await load(f.synth);
    const p = speak('A message already playing.');
    f.real()[0].onstart?.();
    f.synth.speaking = false;
    vi.advanceTimersByTime(2500);
    expect(f.texts()).toHaveLength(1);
    f.end();
    await p;
  });
  it('clears a stuck native queue without skipping into the next sentence', async () => {
    const f = fakeSynth();
    const { speak } = await load(f.synth);
    const p = speak('One long sentence. '.repeat(14));
    f.real()[0].onstart?.();
    vi.advanceTimersByTime(30000);
    expect(f.synth.cancel).toHaveBeenCalledOnce();
    expect(f.texts()).toHaveLength(1);
    expect(await settled(p)).toBe(true);
  });
});

it('flags blocked speech for captions and clears the flag on repeat', async () => {
  const f = fakeSynth();
  const { speak, watchSpeechBlocked, getLastSpoken } = await load(f.synth);
  const blocked = vi.fn();
  const unsubscribe = watchSpeechBlocked(blocked);
  const first = speak('Read mode');
  f.fail('not-allowed');
  await first;
  expect(blocked).toHaveBeenLastCalledWith(true);
  const next = speak(getLastSpoken());
  f.end();
  await next;
  expect(f.texts()).toEqual(['Read mode', 'Read mode']);
  expect(blocked).toHaveBeenLastCalledWith(false);
  unsubscribe();
});

it('resets a silent engine after recording even if paused is false', async () => {
  const f = fakeSynth();
  const { restoreSpeechAfterMic, speak } = await load(f.synth);
  restoreSpeechAfterMic();
  expect(f.synth.cancel).toHaveBeenCalledOnce();
  expect(f.synth.resume).toHaveBeenCalledOnce();
  const reply = speak('Read mode');
  expect(f.texts()).toEqual([]);
  vi.advanceTimersByTime(65);
  expect(f.texts()).toEqual(['Read mode']);
  f.end();
  await reply;
});

it('does not cancel speech already in progress when recording ends', async () => {
  const f = fakeSynth();
  const { restoreSpeechAfterMic, speak } = await load(f.synth);
  const reply = speak('Listening stopped');
  restoreSpeechAfterMic();
  expect(f.synth.cancel).not.toHaveBeenCalled();
  f.end();
  await reply;
});
