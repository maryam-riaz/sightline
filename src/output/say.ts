/**
 * say(): show a message in the captions, speak it, and keep the app status right. Owner: Member 2.
 * Used by App.tsx and the /dev.html bench. Tests: say.test.ts.
 *
 *  - Status 'speaking' while it plays, unless a capture is running: SPEECH_START keeps
 *    'capturing' / 'thinking', so isBusy() still blocks a second capture (modes.ts).
 *  - Only the newest message sets the status back to 'idle' (SPEECH_DONE). A message interrupted by a
 *    newer one ends early, but the newer one is still playing, so the older one must not say "idle".
 *  - Never rejects: speak() always resolves (done, interrupted, stopped, failed or no speech).
 */
import type { StateEvent } from '../input/modes';
import { speak } from './speech';

export type Say = (message: string) => Promise<void>;

/** Numbers every message. There is one speech channel for the whole app, so this is module-wide. */
let latest = 0;

/**
 * @param dispatch the app reducer's dispatch.
 * @param rate read on every message, so a speech rate just changed in settings is used for the very
 *   next sentence.
 */
export function createSay(dispatch: (ev: StateEvent) => void, rate: () => number): Say {
  return (message) => {
    const id = ++latest;
    dispatch({ type: 'MESSAGE', message });
    dispatch({ type: 'SPEECH_START' });
    return speak(message, { rate: rate() }).finally(() => {
      if (id === latest) dispatch({ type: 'SPEECH_DONE' });
    });
  };
}
