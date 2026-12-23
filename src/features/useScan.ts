/**
 * One photo for a full-screen mode: camera → on-device check → request, with cues and spoken advice.
 * Leaving the screen or cancelling aborts the request, and a late reply is ignored (null).
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { DescribeError } from '../ai/client';
import { formatError, formatImageIssue } from '../ai/format';
import { checkFrame } from '../ai/imageCheck';
import { CameraError, captureFrame, ensureCamera } from '../input/camera';
import { newId } from '../lib/ids';
import { log } from '../lib/logger';
import { playCue, startThinking, stopThinking } from '../output/cues';
import { vibrate } from '../output/haptics';

export interface Photo {
  image: string;
  requestId: string;
}

export type ScanResult<T> = { ok: true; data: T } | { ok: false; advice: string };

export function useScan(videoRef: RefObject<HTMLVideoElement | null>) {
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);

  const cancel = useCallback(() => {
    if (!active.current) return;
    active.current.abort();
    active.current = null;
    stopThinking();
    setBusy(false);
  }, []);
  useEffect(() => cancel, [cancel]);

  /** Run `work` on a ready camera. Resolves to null if cancelled or already scanning. */
  const run = useCallback(
    async <T>(
      work: (video: HTMLVideoElement, signal: AbortSignal) => Promise<ScanResult<T>>,
    ): Promise<ScanResult<T> | null> => {
      if (active.current) return null;
      const controller = new AbortController();
      const { signal } = controller;
      active.current = controller;
      setBusy(true);
      playCue('capture');
      vibrate('capture');
      let result: ScanResult<T>;
      try {
        const video = videoRef.current;
        if (!video) throw new Error('Camera unavailable');
        await ensureCamera(video);
        signal.throwIfAborted();
        result = await work(video, signal);
      } catch (err) {
        if (!signal.aborted)
          log.warn('app.error', {
            code:
              err instanceof DescribeError || err instanceof CameraError ? err.code : 'INTERNAL',
          });
        const advice =
          err instanceof CameraError
            ? err.spoken
            : formatError(err instanceof DescribeError ? err.code : 'INTERNAL');
        result = { ok: false, advice };
      }
      // Cancelled: cancel() has already reset the state, and a newer scan may be running.
      if (signal.aborted) return null;
      active.current = null;
      stopThinking();
      setBusy(false);
      const outcome = result.ok ? 'success' : 'error';
      playCue(outcome);
      vibrate(outcome);
      return result;
    },
    [videoRef],
  );

  /** Take a photo and send it with `request`. */
  const scan = useCallback(
    <T>(request: (photo: Photo, signal: AbortSignal) => Promise<ScanResult<T>>) =>
      run<T>(async (video, signal) => {
        const { issue } = checkFrame(video);
        if (issue) return { ok: false, advice: formatImageIssue(issue) };
        const image = await captureFrame(video);
        signal.throwIfAborted();
        startThinking();
        return request({ image, requestId: newId('r') }, signal);
      }),
    [run],
  );

  return { busy, run, scan, cancel };
}
