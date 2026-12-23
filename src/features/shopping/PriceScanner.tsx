import { useEffect, useRef, useState, type RefObject } from 'react';
import { printedRupees, type PriceRequest } from '../../../shared/priceSchemas';
import { DescribeError } from '../../ai/client';
import { formatError, formatImageIssue } from '../../ai/format';
import { checkFrame } from '../../ai/imageCheck';
import { inspectPrice } from '../../ai/inspectClient';
import { CameraError, captureFrame, ensureCamera } from '../../input/camera';
import { GesturePad } from './GesturePad';
import { useAppGestures } from '../../input/gestures';
import { newId } from '../../lib/ids';
import type { Say } from '../../output/say';
import { playCue } from '../../output/cues';
import { vibrate } from '../../output/haptics';

type Source = PriceRequest['source'];
export const scanInstructions = {
  tag: 'Point the camera at one price tag. Double tap the center to scan.',
  receipt: 'Point the camera at the final total on the receipt. Double tap the center to scan.',
};

export function guidedScanInstructions(source: Source) {
  const subject = source === 'tag' ? 'one price tag' : 'the final total on the receipt';
  return 'Point the camera at ' + subject + '. Double tap anywhere to scan. Swipe down to cancel.';
}

interface Props {
  guidedHoldMs?: number;
  source: Source;
  videoRef: RefObject<HTMLVideoElement | null>;
  say: Say;
  onConfirm: (amount: number) => void;
  onCancel: () => void;
}

// The busy state unmounts this recognizer between capture and confirmation.
// Keep it mounted on retake so the swipe can finish on the same touch target.
function ScanAction({
  label,
  message,
  activate,
  repeat,
  retry,
}: {
  label: string;
  message: string;
  activate: () => void;
  repeat: () => void;
  retry: () => void;
}) {
  const bind = useAppGestures(
    (action) => {
      if (action.type === 'CAPTURE') activate();
      if (action.type === 'REPEAT_LAST') repeat();
      if (action.type === 'STOP_SPEAKING') retry();
    },
    { screen: 'main', singleTapMode: false, longPressMs: 600 },
  );

  return (
    <button
      type="button"
      className="scan-action"
      autoFocus
      {...bind()}
      aria-label={label}
      aria-describedby="scan-message"
      onClick={(event) => {
        // Keyboard and screen reader activation arrive as a click without pointer taps.
        if (event.detail === 0) activate();
      }}
    >
      <strong>{label}</strong>
      <span id="scan-message">{message}</span>
    </button>
  );
}

export function PriceScanner({ guidedHoldMs, source, videoRef, say, onConfirm, onCancel }: Props) {
  const instructions = guidedHoldMs ? guidedScanInstructions(source) : scanInstructions[source];
  const [message, setMessage] = useState(instructions);
  const [candidate, setCandidate] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  const name = source === 'tag' ? 'Price tag' : 'Receipt total';

  useEffect(() => () => active.current?.abort(), []);

  function announce(text: string) {
    setMessage(text);
    void say(text);
  }

  function retry() {
    setCandidate(null);
    announce(instructions);
  }

  async function scan() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setBusy(true);
    playCue('capture');
    vibrate('capture');
    announce(source === 'tag' ? 'Reading price tag.' : 'Reading receipt total.');
    try {
      const video = videoRef.current;
      if (!video) throw new Error('Camera unavailable');
      await ensureCamera(video);
      signal.throwIfAborted();
      const { issue } = checkFrame(video);
      if (issue) {
        announce(formatImageIssue(issue) + ' Double tap to retry.');
        return;
      }
      const image = await captureFrame(video);
      signal.throwIfAborted();
      const result = await inspectPrice(
        { task: 'readPrice', requestId: newId('r'), source, image },
        signal,
      );
      signal.throwIfAborted();
      const amount = printedRupees(result.printed);
      if (result.outcome !== 'readable' || amount === null) {
        const reasons = {
          multiple: 'Several amounts are visible. Frame only the one you want.',
          missing: name + ' was not found. Move the camera slightly.',
          unclear: 'The digits are unclear. Hold still and improve the lighting.',
          unsupported: 'Only whole Pakistani rupees are supported.',
          readable: 'I could not verify the amount.',
        };
        announce(reasons[result.outcome] + ' Double tap to retry.');
        return;
      }
      setCandidate(amount);
      announce(
        (result.mock ? 'Demo amount. ' : '') +
          name +
          ' appears to be ' +
          amount +
          ' rupees. Double tap to confirm or swipe down to retake.',
      );
    } catch (error) {
      if (signal.aborted) return;
      const advice =
        error instanceof CameraError
          ? error.spoken
          : formatError(error instanceof DescribeError ? error.code : 'INTERNAL');
      announce(advice + ' Double tap to retry.');
    } finally {
      active.current = null;
      if (!signal.aborted) setBusy(false);
    }
  }

  function cancel() {
    active.current?.abort();
    onCancel();
  }

  if (guidedHoldMs) {
    return (
      <GesturePad
        key={busy ? 'busy' : 'ready'}
        title="Shopping"
        label={busy ? 'Reading' : candidate === null ? name : 'Confirm ' + candidate + ' rupees'}
        message={message}
        say={say}
        longPressMs={guidedHoldMs}
        select={() => {
          if (busy) return;
          if (candidate === null) void scan();
          else onConfirm(candidate);
        }}
        back={candidate === null ? cancel : retry}
      />
    );
  }

  return (
    <div className="shop-entry">
      {busy ? (
        <p role="status" className="scan-wait">
          {message}
        </p>
      ) : (
        <ScanAction
          message={message}
          label={
            candidate === null ? 'Scan ' + name.toLowerCase() : 'Confirm ' + candidate + ' rupees'
          }
          activate={() => (candidate === null ? void scan() : onConfirm(candidate))}
          repeat={() => void say(message)}
          retry={retry}
        />
      )}
      {candidate !== null && <button onClick={retry}>Retake</button>}
      <button onClick={cancel}>Cancel scan</button>
    </div>
  );
}
