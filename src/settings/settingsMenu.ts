/**
 * The spoken settings menu: which options exist, how each is SPOKEN, and what double-tap changes it to.
 * Owner: Member 3. Pure logic (no React, no DOM); tested in settingsMenu.test.ts.
 *
 * Interaction (settings screen):
 *   swipe right / left → next / previous option (wraps around)
 *   double-tap         → change the current option (single tap in single-tap mode)
 *   long-press         → repeat the current option
 *   swipe down or up   → close settings
 * Every change is spoken straight away and saved; a new speech rate is heard in the very next sentence.
 *
 * HCI: one option at a time, always "name: value", so a blind user never has to remember a list
 * (low memory load), and every action gets immediate spoken feedback (Norman: feedback).
 */
import type { Settings } from './settings';

type ValueKey = Exclude<keyof Settings, 'onboarded'>;

export interface ValueItem<K extends ValueKey = ValueKey> {
  kind: 'value';
  key: K;
  label: string;
  /** Values double-tap steps through, in order (wraps around). */
  values: readonly Settings[K][];
  /** How a value is spoken. */
  say: (v: Settings[K]) => string;
}

export interface ActionItem {
  kind: 'action';
  id: 'replayTutorial';
  label: string;
}

export type MenuItem = ValueItem | ActionItem;

const onOff = (v: boolean) => (v ? 'on' : 'off');

function item<K extends ValueKey>(
  key: K,
  label: string,
  values: readonly Settings[K][],
  say: (v: Settings[K]) => string,
): ValueItem {
  return { kind: 'value', key, label, values, say } as unknown as ValueItem;
}

export const MENU: readonly MenuItem[] = [
  item('speechRate', 'Speech rate', [0.8, 1, 1.1, 1.3, 1.6, 2], (v) =>
    v === 1 ? 'normal' : v < 1 ? `slower, ${v}` : `${v} times`,
  ),
  item('defaultDetail', 'Description length', ['short', 'detailed'], (v) => v),
  item('singleTapMode', 'Single tap to take a photo', [false, true], onOff),
  item(
    'longPressMs',
    'Hold time to repeat',
    [400, 600, 900, 1200, 1500],
    (v) => `${v / 1000} seconds`,
  ),
  item('captions', 'Captions', [true, false], onOff),
  item('captionSize', 'Caption size', ['large', 'xlarge'], (v) =>
    v === 'xlarge' ? 'extra large' : 'large',
  ),
  item('highContrast', 'High contrast', [true, false], onOff),
  item('soundCues', 'Sound cues', [true, false], onOff),
  item('haptics', 'Vibration', [true, false], onOff),
  { kind: 'action', id: 'replayTutorial', label: 'Replay tutorial' },
];

/** Wraps any index into the menu (so swiping past the end goes back to the start). */
export function wrapIndex(i: number): number {
  return ((i % MENU.length) + MENU.length) % MENU.length;
}

/** The word for the change gesture in the current tap mode. */
function changeWord(s: Settings): string {
  return s.singleTapMode ? 'Tap' : 'Double tap';
}

/** "Speech rate: 1.1 times. 1 of 10." */
export function describeItem(index: number, s: Settings): string {
  const it = MENU[wrapIndex(index)];
  const pos = `${wrapIndex(index) + 1} of ${MENU.length}.`;
  if (it.kind === 'action') return `${it.label}. ${changeWord(s)} to start. ${pos}`;
  return `${it.label}: ${it.say(s[it.key] as never)}. ${pos}`;
}

/** Spoken when settings open: how to use the screen, then the current option. */
export function openMessage(index: number, s: Settings): string {
  return (
    `Settings. Swipe right or left to move, ${changeWord(s).toLowerCase()} to change, ` +
    `swipe down to close. ${describeItem(index, s)}`
  );
}

export type ChangeResult =
  | { kind: 'changed'; settings: Settings; message: string }
  | { kind: 'action'; id: ActionItem['id']; message: string };

/** What double-tap does on the current option. Returns the new settings (not saved) and what to say. */
export function changeItem(index: number, s: Settings): ChangeResult {
  const it = MENU[wrapIndex(index)];
  if (it.kind === 'action') return { kind: 'action', id: it.id, message: 'Starting tutorial.' };

  const current = s[it.key];
  // Unknown stored value (e.g. an old speech rate): start from the first option.
  const i = it.values.findIndex((v) => v === current);
  const next = it.values[(i + 1) % it.values.length];
  const settings = { ...s, [it.key]: next } as Settings;
  return { kind: 'changed', settings, message: `${it.label}: ${it.say(next as never)}` };
}
