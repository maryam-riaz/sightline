import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { CueName } from '../../shared/events';

const ALL_CUES: CueName[] = ['capture', 'thinking', 'success', 'error', 'modeChange', 'settings'];

class FakeParam {
  value = 0;
  setValueAtTime = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
}

interface FakeOscillator {
  type: string;
  frequency: FakeParam;
  connect: Mock;
  disconnect: Mock;
  start: Mock;
  stop: Mock;
  onended: null | (() => void);
}

/** Stand-in for the browser's AudioContext: records every oscillator it creates. */
class FakeAudioContext {
  static last: FakeAudioContext | null = null;
  state: AudioContextState = 'running';
  currentTime = 0;
  destination = {};
  oscillators: FakeOscillator[] = [];
  close = vi.fn(async () => {
    this.state = 'closed';
  });
  resume = vi.fn(async () => {
    this.state = 'running';
  });
  constructor() {
    FakeAudioContext.last = this;
  }
  createOscillator(): FakeOscillator {
    const o = {
      type: 'sine',
      frequency: new FakeParam(),
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      onended: null,
    };
    this.oscillators.push(o);
    return o;
  }
  createGain() {
    return { gain: new FakeParam(), connect: vi.fn(), disconnect: vi.fn() };
  }
  createBuffer() {
    return {};
  }
  createBufferSource() {
    return { buffer: null, connect: vi.fn(), start: vi.fn() };
  }
}

/** A fresh copy of cues.ts (its state is per module), with or without Web Audio. */
async function load(withAudio = true) {
  vi.resetModules();
  FakeAudioContext.last = null;
  if (withAudio) vi.stubGlobal('AudioContext', FakeAudioContext);
  return import('./cues');
}

const oscillators = () => FakeAudioContext.last?.oscillators ?? [];
/** Frequency each oscillator starts at. */
const startFreqs = () => oscillators().map((o) => o.frequency.setValueAtTime.mock.calls[0][0]);

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('cue design', () => {
  it('every cue has a sound and is shorter than 300 ms', async () => {
    const { TONES, cueDurationMs } = await load();
    for (const name of ALL_CUES) {
      expect(TONES[name].length).toBeGreaterThan(0);
      expect(cueDurationMs(name)).toBeLessThan(300);
    }
  });

  it('success rises, error falls', async () => {
    const { TONES } = await load();
    expect(TONES.success[1].freq).toBeGreaterThan(TONES.success[0].freq);
    expect(TONES.error[0].to).toBeLessThan(TONES.error[0].freq);
  });
});

describe('playCue', () => {
  it('plays the cue’s tones, each stopping within its length', async () => {
    const { playCue } = await load();
    playCue('success');
    expect(oscillators()).toHaveLength(2);
    expect(startFreqs()).toEqual([660, 990]);
    for (const o of oscillators()) {
      const [start] = o.start.mock.calls[0];
      const [stop] = o.stop.mock.calls[0];
      expect(stop - start).toBeLessThan(0.3);
    }
  });

  it('is silent when "Sound cues" is off', async () => {
    const { playCue, bindCueSetting, startThinking } = await load();
    bindCueSetting(() => false);
    playCue('capture');
    startThinking();
    vi.advanceTimersByTime(3000);
    expect(oscillators()).toHaveLength(0);
  });

  it('follows the setting live (the getter is read on every cue)', async () => {
    const { playCue, bindCueSetting } = await load();
    let on = false;
    bindCueSetting(() => on);
    playCue('capture');
    on = true;
    playCue('capture');
    expect(oscillators()).toHaveLength(1);
  });

  it('reports how long until the cue ends, so speech can wait', async () => {
    const { playCue, msUntilCueEnds } = await load();
    expect(msUntilCueEnds()).toBe(0);
    playCue('success');
    expect(msUntilCueEnds()).toBeGreaterThan(250);
    vi.advanceTimersByTime(400);
    expect(msUntilCueEnds()).toBe(0);
  });

  it('does nothing (and does not crash) without Web Audio', async () => {
    const { playCue, unlockAudio, startThinking, stopThinking, msUntilCueEnds } = await load(false);
    expect(() => {
      unlockAudio();
      playCue('error');
      startThinking();
      vi.advanceTimersByTime(2000);
      stopThinking();
    }).not.toThrow();
    expect(msUntilCueEnds()).toBe(0);
  });
});

describe('thinking tick', () => {
  it('ticks until stopThinking()', async () => {
    const { startThinking, stopThinking, isThinking, THINKING_INTERVAL_MS } = await load();
    startThinking();
    vi.advanceTimersByTime(THINKING_INTERVAL_MS * 3);
    expect(oscillators()).toHaveLength(3);
    stopThinking();
    expect(isThinking()).toBe(false);
    vi.advanceTimersByTime(THINKING_INTERVAL_MS * 5);
    expect(oscillators()).toHaveLength(3);
  });

  it.each(['success', 'error'] as const)('stops when the %s cue plays', async (name) => {
    const { startThinking, playCue, isThinking, THINKING_INTERVAL_MS } = await load();
    startThinking();
    vi.advanceTimersByTime(THINKING_INTERVAL_MS);
    playCue(name);
    const after = oscillators().length;
    vi.advanceTimersByTime(THINKING_INTERVAL_MS * 5);
    expect(isThinking()).toBe(false);
    expect(oscillators()).toHaveLength(after);
  });

  it('stops by itself if nobody stops it (e.g. a missed timeout)', async () => {
    const { startThinking, isThinking, THINKING_MAX_MS } = await load();
    startThinking();
    vi.advanceTimersByTime(THINKING_MAX_MS);
    expect(isThinking()).toBe(false);
  });

  it('skips ticks while speech is playing', async () => {
    const { startThinking, THINKING_INTERVAL_MS } = await load();
    const synth = { speaking: true };
    vi.stubGlobal('speechSynthesis', synth);
    startThinking();
    vi.advanceTimersByTime(THINKING_INTERVAL_MS * 3);
    expect(oscillators()).toHaveLength(0);
    synth.speaking = false;
    vi.advanceTimersByTime(THINKING_INTERVAL_MS);
    expect(oscillators()).toHaveLength(1);
  });
});

describe('unlocking audio', () => {
  it('a touch resumes a suspended context, and the cue right after it plays', async () => {
    const { unlockAudio, playCue } = await load();
    playCue('capture'); // creates the context
    const ctx = FakeAudioContext.last!;
    ctx.state = 'suspended';
    unlockAudio();
    expect(ctx.resume).toHaveBeenCalled();
    playCue('capture');
    expect(oscillators()).toHaveLength(2);
  });

  it('skips a cue while audio is suspended without a touch, instead of playing it late', async () => {
    const { playCue } = await load();
    playCue('capture');
    const ctx = FakeAudioContext.last!;
    ctx.state = 'suspended';
    ctx.resume.mockImplementation(async () => {}); // the browser refuses: no touch
    playCue('success');
    expect(oscillators()).toHaveLength(1);
  });
});

describe('audio interruptions', () => {
  it('rebuilds a closed context before playing another cue', async () => {
    const { unlockAudio, playCue } = await load();
    unlockAudio();
    const old = FakeAudioContext.last!;
    old.state = 'closed';
    unlockAudio();
    playCue('capture');
    expect(FakeAudioContext.last).not.toBe(old);
    expect(oscillators()).toHaveLength(1);
  });
  it('recovers a stalled clock even if the browser reports running', async () => {
    const { unlockAudio, playCue } = await load();
    unlockAudio();
    const old = FakeAudioContext.last!;
    vi.advanceTimersByTime(2000);
    old.currentTime = 2;
    unlockAudio();
    expect(FakeAudioContext.last).toBe(old);
    vi.advanceTimersByTime(2000);
    unlockAudio();
    playCue('success');
    expect(old.close).toHaveBeenCalledOnce();
    expect(oscillators().length).toBeGreaterThan(0);
  });
  it('allows user activation to retry a blocked background resume and replaces a hung context', async () => {
    const { unlockAudio, playCue } = await load();
    unlockAudio();
    const old = FakeAudioContext.last!;
    old.state = 'suspended';
    old.resume.mockImplementation(() => new Promise<void>(() => {}));
    playCue('success');
    unlockAudio();
    unlockAudio();
    expect(old.resume).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(2000);
    unlockAudio();
    expect(old.close).toHaveBeenCalledOnce();
    expect(FakeAudioContext.last).not.toBe(old);
  });
});

it('keeps cues silent through recording and the reply until the next gesture', async () => {
  const { unlockAudio, playCue, beginMicCuesPause, endMicCuesPause, msUntilCueEnds } = await load();
  unlockAudio();
  const old = FakeAudioContext.last!;
  playCue('settings');
  beginMicCuesPause();
  expect(old.close).toHaveBeenCalledOnce();
  unlockAudio();
  playCue('capture');
  endMicCuesPause();
  playCue('modeChange');
  expect(FakeAudioContext.last).toBe(old);
  expect(msUntilCueEnds()).toBe(0);
  unlockAudio();
  playCue('success');
  expect(FakeAudioContext.last).not.toBe(old);
  expect(msUntilCueEnds()).toBeGreaterThan(0);
});
