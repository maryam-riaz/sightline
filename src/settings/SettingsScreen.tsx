/**
 * Spoken, gesture-driven settings screen. Owner: Member 3.
 *
 * STATUS: STUB. Visual list only.
 *
 * TODO (Member 3):
 *  [ ] gesture-driven: swipe left/right moves between options, double-tap changes the
 *      current option, swipe up/down leaves settings. Every change is SPOKEN.
 *  [ ] options: speech rate, default detail, single-tap mode, long-press time,
 *      captions on/off + size, high contrast, sound cues, haptics, replay tutorial
 *  [ ] save with saveSettings() on every change
 */
import type { Settings } from './settings';

export function SettingsScreen({ settings }: { settings: Settings }) {
  return (
    <div className="settings" aria-hidden="true">
      <h2>Settings</h2>
      <ul>
        {Object.entries(settings).map(([k, v]) => (
          <li key={k}>
            {k}: <b>{String(v)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
