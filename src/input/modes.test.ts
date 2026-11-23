import { describe, expect, it } from 'vitest';
import { initialState, isBusy, reducer, stepMode } from './modes';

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
});
