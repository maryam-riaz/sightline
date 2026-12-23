import { useEffect, useRef, useState } from 'react';
import type { Say } from '../output/say';

interface Props {
  title: string;
  label: string;
  initial?: string;
  maxLength: number;
  say: Say;
  submit: (text: string) => void;
  cancel: () => void;
}

/** Type a name with the phone's keyboard (its dictation key works here too). */
export function TextPad({ title, label, initial = '', maxLength, say, submit, cancel }: Props) {
  const [text, setText] = useState(initial);
  const [error, setError] = useState('');
  // Phones often open the keyboard only after a real tap, so the first thing here is a big button.
  const [opened, setOpened] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void say(
      `${title}. ${label}. Tap the top of the screen to open the keyboard. Then press Enter.`,
    );
  }, [say, title, label]);

  return (
    <form
      className="feature-form"
      onSubmit={(event) => {
        event.preventDefault();
        const value = text.trim();
        if (value) return submit(value);
        setError('Type a name first.');
        void say('Type a name first.');
      }}
    >
      <h1>{title}</h1>
      {!opened && (
        <button
          type="button"
          autoFocus
          className="open-keyboard"
          onClick={() => {
            input.current?.focus();
            setOpened(true);
          }}
        >
          Open keyboard
        </button>
      )}
      <label htmlFor="feature-text">{label}</label>
      <input
        id="feature-text"
        ref={input}
        autoComplete="off"
        enterKeyHint="done"
        maxLength={maxLength}
        value={text}
        aria-invalid={!!error}
        aria-describedby="feature-text-error"
        onFocus={() => setOpened(true)}
        onChange={(event) => {
          setText(event.target.value);
          setError('');
        }}
      />
      <div id="feature-text-error" role="status">
        {error}
      </div>
      <button type="submit" className="shop-primary">
        Done
      </button>
      <button type="button" onClick={cancel}>
        Cancel
      </button>
    </form>
  );
}
