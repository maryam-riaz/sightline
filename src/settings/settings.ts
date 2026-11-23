/**
 * User settings (accessibility options), saved in localStorage. Owner: Member 3.
 * Member 3 reads speechRate/soundCues/haptics/captionSize from here.
 */
import { log } from '../lib/logger';

export interface Settings {
  /** Speech rate 0.5–2.0 (cognitive/elderly users may want slower). */
  speechRate: number;
  /** Default detail level for descriptions. */
  defaultDetail: 'short' | 'detailed';
  /** One tap captures instead of double tap (motor impairments). */
  singleTapMode: boolean;
  /** How long to hold for "repeat last" (motor impairments). */
  longPressMs: number;
  /** Large captions on screen (low vision / hard of hearing). */
  captions: boolean;
  captionSize: 'large' | 'xlarge';
  /** Yellow-on-black high contrast theme (low vision). */
  highContrast: boolean;
  soundCues: boolean;
  /** Android only. */
  haptics: boolean;
  /** Has the spoken tutorial been played? */
  onboarded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  speechRate: 1.1,
  defaultDetail: 'short',
  singleTapMode: false,
  longPressMs: 600,
  captions: true,
  captionSize: 'large',
  highContrast: true,
  soundCues: true,
  haptics: true,
  onboarded: false,
};

const KEY = 'sightline.settings';

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw
      ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) }
      : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
  log.info('settings.change', { ...s });
}
