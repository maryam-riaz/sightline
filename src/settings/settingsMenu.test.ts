import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './settings';
import { changeItem, describeItem, MENU, openMessage, wrapIndex } from './settingsMenu';

const s = DEFAULT_SETTINGS;
const indexOf = (label: string) => MENU.findIndex((m) => m.label === label);

describe('settings menu', () => {
  it('has every user setting plus replay tutorial', () => {
    const keys = MENU.flatMap((m) => (m.kind === 'value' ? [m.key] : []));
    const expected = Object.keys(DEFAULT_SETTINGS).filter((k) => k !== 'onboarded');
    expect(new Set(keys)).toEqual(new Set(expected));
    expect(MENU.at(-1)).toMatchObject({ kind: 'action', id: 'replayTutorial' });
  });

  it('every default value is one of the values double-tap steps through', () => {
    for (const m of MENU) if (m.kind === 'value') expect(m.values).toContain(s[m.key]);
  });

  it('wraps around both ends', () => {
    expect(wrapIndex(MENU.length)).toBe(0);
    expect(wrapIndex(-1)).toBe(MENU.length - 1);
  });
});

describe('spoken text', () => {
  it('says name, value and position', () => {
    expect(describeItem(0, s)).toBe('Speech rate: 1.1 times. 1 of 10.');
    expect(describeItem(indexOf('Hold time to repeat'), s)).toBe(
      'Hold time to repeat: 0.6 seconds. 4 of 10.',
    );
    expect(describeItem(indexOf('Caption size'), { ...s, captionSize: 'xlarge' })).toMatch(
      /^Caption size: extra large\./,
    );
  });

  it('opening settings explains the gestures first', () => {
    expect(openMessage(0, s)).toMatch(
      /^Settings\. Swipe right or left to move, double tap to change/,
    );
  });

  it('instructions follow single-tap mode', () => {
    const single = { ...s, singleTapMode: true };
    expect(openMessage(0, single)).toContain('tap to change');
    expect(openMessage(0, single)).not.toContain('double tap');
    expect(describeItem(indexOf('Replay tutorial'), single)).toBe(
      'Replay tutorial. Tap to start. 10 of 10.',
    );
  });
});

describe('changing a setting', () => {
  it('steps to the next value and says the new value', () => {
    const r = changeItem(0, s);
    expect(r).toMatchObject({ kind: 'changed', message: 'Speech rate: 1.3 times' });
    if (r.kind === 'changed') expect(r.settings.speechRate).toBe(1.3);
  });

  it('wraps from the last value back to the first', () => {
    const r = changeItem(0, { ...s, speechRate: 2 });
    if (r.kind === 'changed') expect(r.settings.speechRate).toBe(0.8);
    expect(r.message).toBe('Speech rate: slower, 0.8');
  });

  it('toggles on/off settings', () => {
    const r = changeItem(indexOf('Single tap to take a photo'), s);
    expect(r.message).toBe('Single tap to take a photo: on');
    if (r.kind === 'changed') expect(r.settings.singleTapMode).toBe(true);
  });

  it('an unknown stored value restarts from the first option', () => {
    const r = changeItem(0, { ...s, speechRate: 1.25 });
    if (r.kind === 'changed') expect(r.settings.speechRate).toBe(0.8);
  });

  it('does not mutate the settings it was given', () => {
    const copy = { ...s };
    changeItem(0, copy);
    expect(copy).toEqual(s);
  });

  it('replay tutorial is an action, not a value', () => {
    expect(changeItem(indexOf('Replay tutorial'), s)).toEqual({
      kind: 'action',
      id: 'replayTutorial',
      message: 'Starting tutorial.',
    });
  });
});
