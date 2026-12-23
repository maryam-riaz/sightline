/**
 * Lets voice commands reach whichever full-screen pad is open, and lets a pad ask for voice
 * (two-finger tap) without passing handlers through every screen.
 */
export interface PadCommands {
  back: () => void;
  /** Only on screens where "take photo" really takes a photo, so it can never confirm an amount. */
  photo?: () => void;
}

let current: PadCommands | null = null;
let onVoice: (() => void) | null = null;

/** Register the open pad. Returns the clean-up. */
export function registerPad(pad: PadCommands): () => void {
  current = pad;
  return () => {
    if (current === pad) current = null;
  };
}
export const currentPad = () => current;

export function bindVoice(start: () => void): () => void {
  onVoice = start;
  return () => {
    if (onVoice === start) onVoice = null;
  };
}
export const requestVoice = () => onVoice?.();
