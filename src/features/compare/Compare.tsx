import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Product, Slot } from '../../../shared/productSchemas';
import { DescribeError } from '../../ai/client';
import { formatError, formatImageIssue } from '../../ai/format';
import { checkFrame } from '../../ai/imageCheck';
import { inspectProduct } from '../../ai/inspectClient';
import { CameraError, captureFrame, ensureCamera } from '../../input/camera';
import { newId } from '../../lib/ids';
import type { Say } from '../../output/say';
import { GesturePad } from '../shopping/GesturePad';
import { fields, report, review, type Field } from './comparison';

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  say: Say;
  longPressMs: number;
  close: () => void;
}
type Page =
  | { kind: 'scan' | 'busy'; slot: Slot }
  | { kind: 'confirm'; slot: Slot; product: Product; demo: boolean }
  | { kind: 'results' | 'reset' };
const options = [...fields, 'Retake A', 'Retake B', 'Reset', 'Close'] as const;
const first: Page = { kind: 'scan', slot: 'A' };

export function Compare({ videoRef, say, longPressMs, close }: Props) {
  const [items, setItems] = useState<Partial<Record<Slot, Product>>>({});
  const [page, setPage] = useState<Page>(first);
  const [index, setIndex] = useState(0);
  const [field, setField] = useState<Field>('size');
  const [error, setError] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const choice = options[index];
  const slot = 'slot' in page ? page.slot : 'A';
  const complete = items.A && items.B;
  let label: string, message: string;
  switch (page.kind) {
    case 'scan':
      label = 'Scan item ' + slot;
      message =
        error +
        'Compare. Show one product label. Double tap to scan item ' +
        slot +
        '. Hold to repeat. Swipe down to ' +
        (complete ? 'cancel' : slot === 'B' ? 'retake A' : 'exit') +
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
        review(slot, page.product) +
        'Double tap to confirm or swipe down to retake.';
      break;
    case 'reset':
      label = 'Clear both items?';
      message = 'Double tap to clear both items or swipe down to cancel.';
      break;
    case 'results':
      label = choice;
      if (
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
          report(choice, items.A!, items.B!) +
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
      const result = await inspectProduct(
        { task: 'readProductFields', requestId: newId('r'), slot, image },
        signal,
      );
      signal.throwIfAborted();
      if (result.confidence !== 'high' || !Object.values(result.product).some(Boolean))
        return retry('Label unclear. Move closer and hold still.');
      setPage({ kind: 'confirm', slot, product: result.product, demo: result.mock });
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
    setIndex(fields.indexOf(field));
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
        if (complete) results();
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
        const next = { ...items, [slot]: page.product };
        setItems(next);
        if (next.A && next.B) results();
        else scan('B');
        return;
      }
      case 'reset':
        setItems({});
        setIndex(0);
        setField('size');
        scan('A');
        return;
      case 'results':
        if (choice === 'Retake A') scan('A');
        else if (choice === 'Retake B') scan('B');
        else if (choice === 'Reset') setPage({ kind: 'reset' });
        else if (choice === 'Close') close();
        else void say(message);
    }
  }
  function move(step: 1 | -1) {
    const next = (index + step + options.length) % options.length;
    setIndex(next);
    if (next < fields.length) setField(fields[next]);
  }
  return (
    <div className="compare-view" ref={panel}>
      <GesturePad
        review={moreText}
        key={page.kind}
        title="Compare products"
        label={label}
        message={message}
        say={say}
        longPressMs={longPressMs}
        move={page.kind === 'results' ? move : undefined}
        select={select}
        photo={page.kind === 'scan' ? () => void capture() : undefined}
        back={back}
      />
    </div>
  );
}
