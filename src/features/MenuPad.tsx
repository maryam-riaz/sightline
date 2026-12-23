import { useEffect, useState } from 'react';
import type { Say } from '../output/say';
import { tapWord, type Settings } from '../settings/settings';
import { GesturePad } from './shopping/GesturePad';

export interface MenuOption {
  label: string;
  select: () => void;
}

interface Props {
  title: string;
  /** Spoken first, before the current option: a result, or what this menu is for. */
  intro: string;
  options: MenuOption[];
  say: Say;
  settings: Settings;
  back: () => void;
}

/** A spoken list on the full-screen pad: swipe to move, double tap to choose, swipe down to leave. */
export function MenuPad({ title, intro, options, say, settings, back }: Props) {
  const [index, setIndex] = useState(0);
  const [moved, setMoved] = useState(false);
  // The list can get shorter while it is open (a deleted label).
  const option = options[Math.min(index, options.length - 1)];
  const message =
    `${intro} ${option.label}. Swipe right or left for options. ` +
    `${tapWord(settings)} to select. Swipe down to go back.`;
  // Keep navigation quick. A long press always repeats the complete instructions.
  const spoken = moved ? option.label : message;
  useEffect(() => {
    void say(spoken);
  }, [say, spoken]);

  return (
    <GesturePad
      title={title}
      label={option.label}
      message={message}
      say={say}
      longPressMs={settings.longPressMs}
      singleTapMode={settings.singleTapMode}
      move={(step) => {
        setMoved(true);
        setIndex((Math.min(index, options.length - 1) + step + options.length) % options.length);
      }}
      select={option.select}
      back={back}
    />
  );
}
