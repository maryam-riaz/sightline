// Optional platform hint. Speech and Web Audio must still work without this API.
export function setAudioMode(mode: 'auto' | 'playback') {
  try {
    const session = (
      globalThis.navigator as (Navigator & { audioSession?: { type: string } }) | undefined
    )?.audioSession;
    if (session && session.type !== mode) session.type = mode;
  } catch {
    // Unsupported session types must not block speech or microphone access.
  }
}
