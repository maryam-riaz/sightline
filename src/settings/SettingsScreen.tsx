/**
 * Settings screen. Owner: Member 3.
 *
 * The app is self-voicing, so this screen is operated entirely by gestures and speech
 * (see settingsMenu.ts). What's drawn here is for low-vision users, sighted helpers and
 * observers during the study: the current option in very large text, and the full list
 * underneath with the current one highlighted. aria-hidden: the app speaks for itself.
 */
import type { Settings } from './settings';
import { MENU, wrapIndex } from './settingsMenu';

function valueText(item: (typeof MENU)[number], settings: Settings): string {
  return item.kind === 'value' ? item.say(settings[item.key] as never) : '';
}

export function SettingsScreen({ settings, index }: { settings: Settings; index: number }) {
  const current = MENU[wrapIndex(index)];
  const change = settings.singleTapMode ? 'Tap' : 'Double tap';
  return (
    <div className="settings" aria-hidden="true">
      <div className="settings__header">
        Settings · {wrapIndex(index) + 1} of {MENU.length}
      </div>
      <div className="settings__current">
        <div className="settings__label">{current.label}</div>
        <div className="settings__value">
          {current.kind === 'value' ? valueText(current, settings) : `${change} to start`}
        </div>
      </div>
      <div className="settings__hint">
        Swipe ← → to move · {change} to change · Swipe down to close
      </div>
      <ol className="settings__list">
        {MENU.map((m, i) => (
          <li key={m.label} className={i === wrapIndex(index) ? 'is-current' : undefined}>
            <span>{m.label}</span>
            <b>{valueText(m, settings)}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
