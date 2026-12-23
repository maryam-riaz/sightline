import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { listen, parseCommand, parseName } from './voiceCommands';

let mic: FakeMic;
class FakeMic {
  start = vi.fn();
  abort = vi.fn();
  onresult!: (event: { results: { transcript: string }[][] }) => void;
  onend!: () => void;
  onerror!: (event: { error: string }) => void;
  hear(transcript: string) {
    this.onresult({ results: [[{ transcript }]] });
  }
}
beforeEach(() => {
  vi.useFakeTimers();
  mic = new FakeMic();
  vi.stubGlobal('window', {
    webkitSpeechRecognition: vi.fn(function () {
      return mic;
    }),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('holds a command until microphone shutdown and ignores late events', () => {
  const done = vi.fn();
  listen(parseCommand, done);
  mic.hear('Open Clothing');
  mic.onerror({ error: 'aborted' });
  vi.advanceTimersByTime(600);
  expect(done).not.toHaveBeenCalled();
  mic.onend();
  expect(done).not.toHaveBeenCalled();
  vi.advanceTimersByTime(250);
  expect(done).toHaveBeenCalledWith({
    kind: 'heard',
    value: { type: 'open', feature: 'clothing' },
  });
  mic.onend();
  mic.hear('Read');
  vi.runAllTimers();
  expect(done).toHaveBeenCalledOnce();
});
it('also waits for shutdown before speaking a label name', () => {
  const done = vi.fn();
  listen(parseName, done);
  mic.abort.mockImplementation(() => mic.onend());
  mic.hear('Green tea.');
  expect(done).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(done).toHaveBeenCalledWith({ kind: 'heard', value: 'Green tea' });
  expect(mic.abort).toHaveBeenCalledOnce();
});
it('cancelling during shutdown prevents a delayed command', () => {
  const done = vi.fn();
  const session = listen(parseCommand, done);
  mic.hear('Take a photo');
  mic.onend();
  session.cancel();
  vi.runAllTimers();
  expect(done).toHaveBeenCalledWith({ kind: 'cancelled' });
  expect(done).toHaveBeenCalledOnce();
});
it('recovers when end never arrives', () => {
  const done = vi.fn();
  listen(parseCommand, done);
  mic.onerror({ error: 'not-allowed' });
  vi.advanceTimersByTime(2000);
  expect(done).toHaveBeenCalledWith({ kind: 'denied' });
  mic.onend();
  vi.runAllTimers();
  expect(done).toHaveBeenCalledOnce();
});
it('handles a silent end without aborting again', () => {
  const done = vi.fn();
  listen(parseCommand, done);
  mic.onend();
  vi.runAllTimers();
  expect(mic.abort).not.toHaveBeenCalled();
  expect(done).toHaveBeenCalledWith({ kind: 'silent' });
});
it('delivers a synchronous startup failure after session registration', () => {
  vi.stubGlobal('window', {
    SpeechRecognition: class extends FakeMic {
      start = vi.fn(() => {
        throw Error('blocked');
      });
    },
  });
  const done = vi.fn();
  listen(parseCommand, done);
  expect(done).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(done).toHaveBeenCalledWith({ kind: 'failed' });
});

it('waits for stop without overriding the browser audio session', () => {
  const setType = vi.fn();
  const session = Object.defineProperty({}, 'type', { get: () => 'auto', set: setType });
  vi.stubGlobal('navigator', { audioSession: session });
  const stop = vi.fn();
  Object.assign(mic, { stop });
  const done = vi.fn();
  listen(parseCommand, done);
  expect(setType).not.toHaveBeenCalled();
  mic.hear('read');
  expect(stop).toHaveBeenCalledOnce();
  expect(mic.abort).not.toHaveBeenCalled();
  expect(done).not.toHaveBeenCalled();
  mic.onend();
  expect(setType).not.toHaveBeenCalled();
  expect(done).not.toHaveBeenCalled();
  vi.advanceTimersByTime(250);
  expect(done).toHaveBeenCalledWith({ kind: 'heard', value: { type: 'mode', mode: 'read' } });
});
it('forces a hung stop to release without delivering a command twice', () => {
  Object.assign(mic, { stop: vi.fn() });
  const done = vi.fn();
  listen(parseName, done);
  mic.hear('Green tea');
  vi.advanceTimersByTime(1900);
  expect(mic.abort).toHaveBeenCalledOnce();
  mic.onend();
  vi.runAllTimers();
  expect(done).toHaveBeenCalledOnce();
});
it('still returns a result when audio session switching is unavailable', () => {
  vi.stubGlobal('navigator', {
    get audioSession() {
      throw Error('unsupported');
    },
  });
  const done = vi.fn();
  listen(parseCommand, done);
  mic.hear('Read');
  mic.onend();
  vi.runAllTimers();
  expect(done).toHaveBeenCalledOnce();
});
