import { useEffect, useState, type RefObject } from 'react';
import type { Say } from '../output/say';
import { tapWord, type Settings } from '../settings/settings';
import { GesturePad } from './shopping/GesturePad';
import { useScan, type Photo, type ScanResult } from './useScan';

interface Props<T> {
  title: string;
  label: string;
  /** What to point the camera at. The gesture instructions are added here. */
  instructions: string;
  busyMessage: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  say: Say;
  settings: Settings;
  /** Sends the photo to the server. */
  request?: (photo: Photo, signal: AbortSignal) => Promise<ScanResult<T>>;
  /** Or: reads the live video on the phone, without uploading anything. */
  local?: (video: HTMLVideoElement, signal: AbortSignal) => Promise<ScanResult<T>>;
  /** Return what to say, or nothing when the parent moves to another screen. */
  onResult: (data: T) => string | void;
  back: () => void;
}

/** Point, double tap, hear the result; double tap again to retry. */
export function ScanPad<T>({
  title,
  label,
  instructions,
  busyMessage,
  videoRef,
  say,
  settings,
  request,
  local,
  onResult,
  back,
}: Props<T>) {
  const { busy, run, scan, cancel } = useScan(videoRef);
  const tap = tapWord(settings);
  const ready = `${instructions} ${tap} to scan. Swipe down to go back.`;
  const [result, setResult] = useState('');
  const message = busy ? busyMessage : result || ready;
  useEffect(() => {
    void say(message);
  }, [say, message]);

  async function capture() {
    const outcome = local ? await run(local) : request ? await scan(request) : null;
    if (!outcome) return;
    const text = outcome.ok ? onResult(outcome.data) : outcome.advice;
    if (text) setResult(`${text} ${tap} to scan again.`);
  }

  return (
    <GesturePad
      title={title}
      label={busy ? 'Working' : label}
      message={message}
      say={say}
      longPressMs={settings.longPressMs}
      singleTapMode={settings.singleTapMode}
      select={() => void capture()}
      photo={() => void capture()}
      back={() => {
        if (!busy) return back();
        cancel();
        setResult(`Cancelled. ${ready}`);
      }}
    />
  );
}
