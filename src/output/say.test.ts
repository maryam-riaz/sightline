import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialState, isBusy, reducer, type AppState, type StateEvent } from '../input/modes';

/**
 * Stand-in for speech.ts: like the real one, a new message interrupts the current one, whose promise
 * resolves at once. finish() = the current message ends normally, stop() = swipe down.
 */
function fakeSpeech() {
  const calls: { text: string; rate?: number }[] = [];
  let current: (() => void) | null = null;
  const end = () => {
    const r = current;
    current = null;
    r?.();
  };
  const speak = vi.fn((text: string, opts: { rate?: number } = {}) => {
    end(); // interrupt
    calls.push({ text, rate: opts.rate });
    return new Promise<void>((resolve) => {
      current = resolve;
    });
  });
  return { speak, calls, finish: end, stop: end };
}

/** A fresh say.ts wired to the real reducer, starting from `status`. */
async function setup(status: AppState['status'] = 'idle', rate = () => 1.1) {
  vi.resetModules();
  const speech = fakeSpeech();
  vi.doMock('./speech', () => ({ speak: speech.speak }));
  const { createSay } = await import('./say');
  const app = { state: { ...initialState, status } as AppState, events: [] as string[] };
  const dispatch = (ev: StateEvent) => {
    app.state = reducer(app.state, ev);
    app.events.push(ev.type);
  };
  return { say: createSay(dispatch, rate), app, speech };
}

/** Lets promise callbacks (the .finally in say) run. */
const flush = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  vi.doUnmock('./speech');
});

describe('say', () => {
  it('captions the message, shows speaking, and goes idle when it has been said', async () => {
    const { say, app, speech } = await setup();
    const p = say('Read mode');
    expect(app.state.lastMessage).toBe('Read mode');
    expect(app.state.status).toBe('speaking');
    speech.finish();
    await p;
    expect(app.state.status).toBe('idle');
  });

  it('reads the speech rate on every message (a new setting applies at once)', async () => {
    let rate = 1.1;
    const { say, speech } = await setup('idle', () => rate);
    void say('One');
    rate = 1.6;
    void say('Two');
    expect(speech.calls.map((c) => c.rate)).toEqual([1.1, 1.6]);
  });

  it('a message interrupted by a newer one does not set idle while the newer one plays', async () => {
    const { say, app, speech } = await setup();
    const first = say('A long description.');
    const second = say('Describe mode');
    await first; // interrupted: resolved
    await flush();
    expect(app.state.status).toBe('speaking');
    expect(app.state.lastMessage).toBe('Describe mode');
    speech.finish();
    await second;
    expect(app.state.status).toBe('idle');
    expect(app.events.filter((e) => e === 'SPEECH_DONE')).toHaveLength(1);
  });

  it('stopping speech (swipe down) goes idle', async () => {
    const { say, app, speech } = await setup();
    const p = say('A long description.');
    speech.stop();
    await p;
    expect(app.state.status).toBe('idle');
  });

  it('speech during a capture keeps it busy, so no second capture can start', async () => {
    const { say, app, speech } = await setup('thinking');
    const p = say('Still working. Please wait.');
    expect(app.state.status).toBe('thinking');
    expect(isBusy(app.state)).toBe(true);
    speech.finish();
    await p;
    expect(app.state.status).toBe('thinking');
  });
});
