import { useEffect, useRef, useState } from 'react';
import { capitalize } from '../ai/format.common';
import { requestName } from '../input/padCommands';
import { NAME_PROBLEMS, voiceSupported, VOICE_NOTICE } from '../input/voiceCommands';
import { voiceNoticeHeard } from '../input/voiceNotice';
import type { Say } from '../output/say';
import { tapWord, type Settings } from '../settings/settings';
import { GesturePad } from './shopping/GesturePad';
import { TextPad } from './TextPad';

interface Props {
  title: string;
  /** What to say, as a question or instruction: "What should I find?" */
  prompt: string;
  /** The field's label when typing instead. */
  typeLabel: string;
  initial?: string;
  maxLength: number;
  say: Say;
  settings: Settings;
  submit: (name: string) => void;
  cancel: () => void;
}

/**
 * Say a name, hear it back, then use it. Always read back, so a misheard name is never used silently.
 * Typing is the fallback, and the only way in browsers without speech recognition.
 */
export function NamePad({
  title,
  prompt,
  typeLabel,
  initial,
  maxLength,
  say,
  settings,
  submit,
  cancel,
}: Props) {
  const tap = tapWord(settings);
  const ask = `${tap}, then say it. Swipe left to type instead. Swipe down to cancel.`;
  const [typing, setTyping] = useState(() => !voiceSupported());
  const [heard, setHeard] = useState('');
  const [message, setMessage] = useState(`${prompt} ${ask}`);
  const stopListening = useRef<(() => void) | null>(null);
  useEffect(() => () => stopListening.current?.(), []);
  // Said again after every attempt, even when the words are the same as last time.
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!typing) void say(message);
  }, [say, message, turn, typing]);

  function announce(text: string) {
    setMessage(text);
    setTurn((n) => n + 1);
  }

  function listen() {
    if (!voiceNoticeHeard()) return announce(`${VOICE_NOTICE} ${ask}`);
    stopListening.current = requestName((result) => {
      stopListening.current = null;
      if (result.kind !== 'heard') {
        const next = heard ? `Still ${heard}. ${tap} to use it.` : ask;
        return announce(`${NAME_PROBLEMS[result.kind]} ${next}`);
      }
      const name = capitalize(result.value);
      if (name.length > maxLength) return announce(`That name is too long. ${ask}`);
      setHeard(name);
      announce(
        `${name}. ${tap} to use it. Swipe right to say it again. ` +
          'Swipe left to type instead. Swipe down to cancel.',
      );
    });
  }

  if (typing)
    return (
      <TextPad
        title={title}
        label={typeLabel}
        initial={heard || initial}
        maxLength={maxLength}
        say={say}
        submit={submit}
        cancel={cancel}
      />
    );

  return (
    <GesturePad
      title={title}
      label={heard || 'Say the name'}
      message={message}
      say={say}
      longPressMs={settings.longPressMs}
      singleTapMode={settings.singleTapMode}
      move={(step) => (step === 1 ? listen() : setTyping(true))}
      select={() => (heard ? submit(heard) : listen())}
      back={cancel}
    />
  );
}
