import { useEffect, useState } from 'react';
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
  useEffect(() => {
    void say(`${title}. ${label}. Then press Enter.`);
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
      <label htmlFor="feature-text">{label}</label>
      <input
        id="feature-text"
        autoFocus
        autoComplete="off"
        enterKeyHint="done"
        maxLength={maxLength}
        value={text}
        aria-invalid={!!error}
        aria-describedby="feature-text-error"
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
