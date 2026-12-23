import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Slot } from '../../../shared/productSchemas';
import { DescribeError } from '../../ai/client';
import { formatError, formatImageIssue } from '../../ai/format';
import { checkFrame } from '../../ai/imageCheck';
import { CameraError, captureFrame, ensureCamera } from '../../input/camera';
import { newId } from '../../lib/ids';
import type { Say } from '../../output/say';
import { GesturePad } from '../shopping/GesturePad';

export interface ScanProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  say: Say;
  longPressMs: number;
  close: () => void;
}
type Setup<T> = ScanProps & {
  title: string;
  instruction: string;
  inspect: (
    image: string,
    slot: Slot,
    requestId: string,
    signal: AbortSignal,
  ) => Promise<{ retry: string } | { item: T; demo: boolean }>;
  review: (slot: Slot, item: T) => string;
  single?: (item: T) => string;
  fields: readonly string[];
  report: (index: number, a: T, b: T) => string;
};
type Page<T> =
  | { kind: 'scan' | 'busy'; slot: Slot }
  | { kind: 'confirm'; slot: Slot; item: T; demo: boolean }
  | { kind: 'results' | 'reset' };
export function TwoItemScan<T extends object>({
  videoRef,
  say,
  longPressMs,
  close,
  title,
  instruction,
  inspect,
  review,
  fields,
  report,
  single,
}: Setup<T>) {
  const [items, setItems] = useState<Partial<Record<Slot, T>>>({});
  const [page, setPage] = useState<Page<T>>({ kind: 'scan', slot: 'A' });
  const [index, setIndex] = useState(0);
  const [field, setField] = useState(0);
  const [error, setError] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const solo = !!(single && items.A && !items.B);
  const options = solo
    ? ['Add garment B', 'Retake A', 'Reset', 'Close']
    : [...fields, 'Retake A', 'Retake B', 'Reset', 'Close'];
  const choice = options[index];
  const slot = 'slot' in page ? page.slot : 'A';
  const canReturn = solo || !!(items.A && items.B);
  let label: string, message: string;
  switch (page.kind) {
    case 'scan':
      label = 'Scan item ' + slot;
      message =
        error +
        instruction +
        ' Double tap to scan item ' +
        slot +
        '. Hold to repeat. Swipe down to ' +
        (canReturn ? 'cancel' : slot === 'B' ? 'retake A' : 'exit') +
        '.';
      break;
    case 'busy':
      label = 'Reading ' + slot;
      message = label + '. Swipe down to cancel.';
      break;
    case 'confirm':
      label = 'Confirm ' + slot;
      message =
        (page.demo ? 'Demo. ' : '') +
        review(slot, page.item) +
        'Double tap to confirm or swipe down to retake.';
      break;
    case 'reset':
      label = solo ? 'Clear garment A?' : 'Clear both items?';
      message = 'Double tap to clear or swipe down to cancel.';
      break;
    case 'results':
      label = choice;
      if (choice === 'Add garment B' && single && items.A) {
        message =
          single(items.A) +
          ' Double tap to compare with a second garment. Swipe right for options or down to exit.';
      } else if (
        choice === 'Reset' ||
        choice === 'Close' ||
        choice === 'Retake A' ||
        choice === 'Retake B'
      ) {
        message = choice + '. Double tap to select. Swipe left or right for more options.';
      } else {
        message =
          choice +
          '. ' +
          report(index, items.A!, items.B!) +
          ' Swipe right or left for fields and retakes. Hold to repeat. Swipe down to exit.';
      }
  }
  useEffect(() => {
    panel.current?.scrollTo(0, 0);
    void say(message);
  }, [say, message]);

  // Native vertical panning is disabled on the full-screen gesture surface.
  function moreText() {
    const view = panel.current;
    if (!view) return;
    const { scrollTop, scrollHeight, clientHeight } = view;
    if (scrollHeight <= clientHeight) return;
    view.scrollTop =
      scrollTop + clientHeight >= scrollHeight - 1 ? 0 : scrollTop + Math.max(1, clientHeight - 60);
  }

  function scan(target: Slot) {
    setError('');
    setPage({ kind: 'scan', slot: target });
  }
  async function capture() {
    if (active.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setPage({ kind: 'busy', slot });
    function retry(reason: string) {
      setError(reason + ' ');
      setPage({ kind: 'scan', slot });
    }
    try {
      const video = videoRef.current;
      if (!video) throw new Error('Camera unavailable');
      await ensureCamera(video);
      signal.throwIfAborted();
      const { issue } = checkFrame(video);
      if (issue) return retry(formatImageIssue(issue));
      const image = await captureFrame(video);
      signal.throwIfAborted();
      const result = await inspect(image, slot, newId('r'), signal);
      signal.throwIfAborted();
      if ('retry' in result) return retry(result.retry);
      setPage({ kind: 'confirm', slot, ...result });
    } catch (e) {
      if (!signal.aborted)
        retry(
          e instanceof CameraError
            ? e.spoken
            : formatError(e instanceof DescribeError ? e.code : 'INTERNAL'),
        );
    } finally {
      if (active.current === controller) active.current = null;
    }
  }
  function results() {
    setIndex(field);
    setPage({ kind: 'results' });
  }
  function back() {
    switch (page.kind) {
      case 'busy':
        active.current?.abort();
        active.current = null;
        scan(slot);
        break;
      case 'confirm':
        scan(slot);
        break;
      case 'scan':
        if (canReturn) results();
        else if (slot === 'B') scan('A');
        else close();
        break;
      case 'reset':
        results();
        break;
      case 'results':
        close();
        break;
    }
  }
  function select() {
    switch (page.kind) {
      case 'busy':
        return;
      case 'scan':
        void capture();
        return;
      case 'confirm': {
        const next = { ...items, [slot]: page.item };
        setItems(next);
        if (single || (next.A && next.B)) results();
        else scan('B');
        return;
      }
      case 'reset':
        setItems({});
        setIndex(0);
        setField(0);
        scan('A');
        return;
      case 'results':
        if (choice === 'Retake A') scan('A');
        else if (choice === 'Retake B' || choice === 'Add garment B') scan('B');
        else if (choice === 'Reset') setPage({ kind: 'reset' });
        else if (choice === 'Close') close();
        else void say(message);
    }
  }
  function move(step: 1 | -1) {
    const next = (index + step + options.length) % options.length;
    setIndex(next);
    if (!solo && next < fields.length) setField(next);
  }
  return (
    <div className="compare-view" ref={panel}>
      <GesturePad
        review={moreText}
        key={page.kind}
        title={title}
        label={label}
        message={message}
        say={say}
        longPressMs={longPressMs}
        move={page.kind === 'results' ? move : undefined}
        select={select}
        back={back}
      />
    </div>
  );
}
