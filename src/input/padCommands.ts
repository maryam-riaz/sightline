/**
 * Lets voice commands reach whichever full-screen pad is open, and lets a pad ask for voice
 * (two-finger tap) or for a spoken name without passing handlers through every screen.
 * App owns the microphone, so there is only ever one session.
 */
import type { ListenResult } from './voiceCommands';

export interface PadCommands {
  back: () => void;
  /** Only on screens where "take photo" really takes a photo, so it can never confirm an amount. */
  photo?: () => void;
}

let current: PadCommands | null = null;
export interface Voice {
  command: () => void;
  /** Listen for a name. Returns the cancel. */
  name: (done: (result: ListenResult<string>) => void) => () => void;
}
let voice: Voice | null = null;

/** Register the open pad. Returns the clean-up. */
export function registerPad(pad: PadCommands): () => void {
  current = pad;
  return () => {
    if (current === pad) current = null;
  };
}
export const currentPad = () => current;

export function bindVoice(next: Voice): () => void {
  voice = next;
  return () => {
    if (voice === next) voice = null;
  };
}
export const requestVoice = () => voice?.command();
export const requestName: Voice['name'] = (done) => voice?.name(done) ?? (() => {});
