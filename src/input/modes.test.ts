import { describe, expect, it } from 'vitest';
import { DETAIL_LABELS, initialState, isBusy, reducer, stepMode } from './modes';

describe('mode state machine', () => {
  it('cycles modes forward and backward', () => {
    expect(stepMode('describe', 1)).toBe('read');
    expect(stepMode('read', 1)).toBe('describe');
    expect(stepMode('describe', -1)).toBe('read');
  });

  it('NEXT_MODE updates mode and the spoken label', () => {
    const s = reducer(initialState, { type: 'NEXT_MODE' });
    expect(s.mode).toBe('read');
    expect(s.lastMessage).toBe('Read mode');
  });

  it('toggles detail', () => {
    expect(reducer(initialState, { type: 'TOGGLE_DETAIL' }).detail).toBe('detailed');
  });

  it('is busy while capturing or thinking', () => {
    expect(isBusy({ ...initialState, status: 'thinking' })).toBe(true);
    expect(isBusy({ ...initialState, status: 'speaking' })).toBe(false);
  });

  it('SPEECH_DONE goes back to idle only if still speaking', () => {
    const done = { type: 'SPEECH_DONE' } as const;
    expect(reducer({ ...initialState, status: 'speaking' }, done).status).toBe('idle');
    // A capture started while the last sentence was being said: it must stay busy.
    expect(reducer({ ...initialState, status: 'capturing' }, done).status).toBe('capturing');
    expect(reducer({ ...initialState, status: 'thinking' }, done).status).toBe('thinking');
    expect(reducer({ ...initialState, status: 'error' }, done).status).toBe('error');
  });

  it('SPEECH_START shows speaking, but never ends a running capture', () => {
    const start = { type: 'SPEECH_START' } as const;
    expect(reducer({ ...initialState, status: 'idle' }, start).status).toBe('speaking');
    expect(reducer({ ...initialState, status: 'error' }, start).status).toBe('speaking');
    // "Still working" or a mode name said while waiting: the capture must stay busy.
    expect(reducer({ ...initialState, status: 'capturing' }, start).status).toBe('capturing');
    expect(reducer({ ...initialState, status: 'thinking' }, start).status).toBe('thinking');
  });

  it('names the length in the words of the mode (Read reads, it does not describe)', () => {
    expect(DETAIL_LABELS.describe).toEqual({
      short: 'Short descriptions',
      detailed: 'Detailed descriptions',
    });
    expect(DETAIL_LABELS.read.short).toBe('Short reading. Key facts only.');
    expect(DETAIL_LABELS.read.detailed).toBe('Detailed reading. All the text.');
    for (const label of Object.values(DETAIL_LABELS.read)) expect(label).not.toMatch(/descri/i);
  });
});
