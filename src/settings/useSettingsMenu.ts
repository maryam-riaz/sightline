/**
 * Live settings + the settings menu position. Owner: Member 3.
 *
 * Settings used to be read once at startup; now a change applies immediately everywhere
 * (speech rate, captions, contrast, tap mode, long-press time) and is saved to localStorage.
 *
 * Refs are updated synchronously inside the handlers, so two quick gestures in a row
 * (e.g. change, then move) always see the latest values, and say() can read the new
 * speech rate in the same tick the setting changed.
 */
import { useCallback, useRef, useState } from 'react';
import { loadSettings, saveSettings, type Settings } from './settings';
import {
  changeItem,
  describeItem,
  MENU,
  openMessage,
  wrapIndex,
  type ChangeResult,
} from './settingsMenu';

export function useSettingsMenu() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [index, setIndex] = useState(0);
  const settingsRef = useRef(settings);
  const indexRef = useRef(index);

  /** The latest settings, even within the same tick as a change (e.g. the new speech rate). */
  const currentSettings = useCallback(() => settingsRef.current, []);

  /** Spoken when settings open: instructions + the current option. */
  const open = useCallback(() => openMessage(indexRef.current, settingsRef.current), []);

  /** Move to the next (+1) / previous (-1) option and return what to say. */
  const move = useCallback((step: 1 | -1) => {
    const i = wrapIndex(indexRef.current + step);
    indexRef.current = i;
    setIndex(i);
    return describeItem(i, settingsRef.current);
  }, []);

  /** Change the current option (double-tap). Saves and applies it; returns what happened. */
  const change = useCallback((): ChangeResult & { previous: Settings } => {
    const previous = settingsRef.current;
    const r = changeItem(indexRef.current, previous);
    if (r.kind === 'changed') {
      settingsRef.current = r.settings;
      setSettings(r.settings);
      saveSettings(r.settings);
    }
    return { ...r, previous };
  }, []);

  /** Mark the tutorial as played (or not), and save. */
  const setOnboarded = useCallback((onboarded: boolean) => {
    const next = { ...settingsRef.current, onboarded };
    settingsRef.current = next;
    setSettings(next);
    saveSettings(next);
  }, []);

  return { settings, currentSettings, index, menu: MENU, open, move, change, setOnboarded };
}
