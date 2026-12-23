/**
 * User settings (accessibility options), saved in localStorage. Owner: Member 3.
 * Read by: speech.ts (speechRate), cues.ts (soundCues), haptics.ts (haptics) [Member 2]; Captions.tsx (captionSize) [Member 3].
 */
import type { Detail } from '../../shared/schemas';
import { log } from '../lib/logger';

export interface Settings {
  /** Speech rate 0.5–2.0 (cognitive/elderly users may want slower). */
  speechRate: number;
  /** Default detail level for descriptions. */
  defaultDetail: Detail;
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
  /** Also say how to centre something the camera already found (src/ai/framing.ts). */
  framingHints: boolean;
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
  framingHints: true,
  haptics: true,
  onboarded: false,
};

/**
 * The name of the main gesture (take a photo, change a setting) in the current tap mode:
 * "Double tap", or "Tap" in single-tap mode. Used by the settings menu, settings screen and tutorial.
 */
export function tapWord(s: Pick<Settings, 'singleTapMode'>): 'Tap' | 'Double tap' {
  return s.singleTapMode ? 'Tap' : 'Double tap';
}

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
