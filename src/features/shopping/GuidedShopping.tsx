import { useEffect, useState, type RefObject } from 'react';
import type { Say } from '../../output/say';
import { GesturePad } from './GesturePad';
import { type ScanSource, PriceScanner, guidedScanInstructions } from './PriceScanner';
import {
  changeReport,
  confirmScannedAmount,
  shoppingReducer,
  summarizePurchase,
  type ShoppingState,
} from './money';

interface Props {
  state: ShoppingState;
  update: (state: ShoppingState) => void;
  say: Say;
  longPressMs: number;
  videoRef: RefObject<HTMLVideoElement | null>;
  controls: () => void;
  compare: () => void;
  close: () => void;
}

type Page = 'menu' | 'price' | 'payment' | 'change' | 'confirm' | 'reset' | 'undo' | 'undoChange';
const navigation =
  'Swipe right or left for options. Double tap anywhere to select. Hold to repeat. Swipe down to go back.';
const digits = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  'Delete last digit',
  'Review amount',
];

function summary(state: ShoppingState) {
  const { price } = state.purchase;
  if (price === null) return 'No price entered.';
  const { paid, stillDue, expected } = summarizePurchase(state.purchase);
  const balance = stillDue
    ? stillDue + ' rupees still due.'
    : expected
      ? expected + ' rupees expected change.'
      : 'Paid in full. No change due.';
  return (
    'Price ' +
    price +
    ' rupees. Paid ' +
    paid +
    ' rupees. ' +
    balance +
    ' ' +
    changeReport(state.purchase)
  );
}

export function GuidedShopping({
  state,
  update,
  say,
  longPressMs,
  videoRef,
  close,
  controls,
  compare,
}: Props) {
  const [page, setPage] = useState<Page>('menu');
  const [scan, setScan] = useState<ScanSource | null>(null);
  const [index, setIndex] = useState(0);
  const [amount, setAmount] = useState('');
  const [announcement, setAnnouncement] = useState<'full' | 'choice' | 'digits'>('full');
  const [notice, setNotice] = useState('');
  const { purchase, revision, pending } = state;
  const last = purchase.payments.at(-1);
  const lastChange = purchase.receivedChange.at(-1);
  const { expected, changeShort } = summarizePurchase(purchase);
  const checking = expected !== null && (expected > 0 || lastChange !== undefined);
  const changeActions = ['Scan returned banknote', 'Enter received change'];
  const options = [
    ...(checking ? changeActions : []),
    ...(lastChange !== undefined ? ['Undo last change'] : []),
    ...(purchase.price === null ? [] : ['Add payment', 'Scan banknote', 'Hear totals']),
    ...(expected === 0 && !checking ? changeActions : []),
    'Scan price tag',
    'Scan receipt',
    purchase.price === null ? 'Enter price' : 'Edit price',
    ...(last === undefined ? [] : ['Undo last payment']),
    ...(purchase.price === null ? [] : ['New purchase']),
    'Close Shopping',
    'Manual controls',
    'Compare products',
  ];
  const entering = page === 'price' || page === 'payment' || page === 'change';
  const choices = entering ? digits : options;
  const selected = choices[index];
  const current = amount ? 'Entered ' + amount.split('').join(' ') + '.' : 'No digits entered.';
  const heading = page === 'menu' ? 'Shopping' : entering ? 'Enter ' + page : 'Review';
  let label = selected;
  let prompt = selected + '. ' + navigation;
  if (page === 'menu' && index === 0) {
    const hint = checking
      ? changeShort
        ? 'Swipe right to enter coins. '
        : ''
      : purchase.price === null || lastChange !== undefined
        ? ''
        : 'Swipe right to scan a banknote. ';
    prompt =
      'Shopping. ' +
      summary(state) +
      ' ' +
      hint +
      prompt +
      ' Swipe left twice for manual controls.';
  }
  if (entering) {
    label = index < 10 ? 'Digit ' + selected : selected;
    prompt =
      heading +
      '. ' +
      current +
      ' ' +
      label +
      '. Swipe left or right to choose. Double tap to enter. Swipe up to review, down to cancel.';
  } else if (page === 'confirm' && pending) {
    label = 'Confirm ' + pending.kind + ' of ' + pending.amount + ' rupees';
    prompt = label + '? Double tap to confirm or swipe down to edit.';
  } else if (page === 'reset' || page === 'undo' || page === 'undoChange') {
    label =
      page === 'undoChange'
        ? 'Undo returned change of ' + lastChange + ' rupees'
        : page === 'reset'
          ? 'Clear this purchase'
          : 'Undo last payment of ' + last + ' rupees';
    prompt = label + '? Double tap to confirm or swipe down to cancel.';
  }
  const message = notice ? notice + ' ' + prompt : prompt;
  // Keep navigation quick. A long press always repeats the complete instructions.
  const spoken = announcement === 'choice' ? label : announcement === 'digits' ? current : message;
  useEffect(() => {
    if (!scan) void say(spoken);
  }, [spoken, say, scan]);

  function go(next: Page, feedback = '') {
    setAnnouncement('full');
    setIndex(0);
    setPage(next);
    setNotice(feedback);
  }

  function finish(next: ShoppingState, feedback: string) {
    update(next);
    setAmount('');
    setScan(null);
    go('menu', feedback);
  }

  function review() {
    if (!entering) return;
    const next = shoppingReducer(state, { type: 'propose', kind: page, input: amount, revision });
    if (!next.pending) {
      const error =
        next.error === 'totalTooLarge' ? 'Total too large.' : 'Enter a positive whole number.';
      void say(error + ' ' + message);
      return;
    }
    update(next);
    go('confirm');
  }

  function back() {
    if (page === 'menu') return close();
    if (page === 'confirm' && pending) {
      update(shoppingReducer(state, { type: 'cancel', revision }));
      go(pending.kind);
      return;
    }
    setAmount('');
    go('menu', 'Cancelled.');
  }

  function select() {
    if (entering) {
      if (selected === 'Review amount') return review();
      if (selected === 'Delete last digit') {
        if (!amount) {
          void say('No digits to delete. ' + message);
          return;
        }
        setAmount(amount.slice(0, -1));
      } else {
        if (amount.length >= 16) {
          void say('Amount too long. Choose delete last digit.');
          return;
        }
        setAmount(amount + selected);
      }
      setAnnouncement('digits');
      return;
    }
    if (page === 'confirm')
      return finish(shoppingReducer(state, { type: 'confirm', revision }), 'Amount confirmed.');
    if (page === 'undoChange')
      return finish(
        shoppingReducer(state, { type: 'undo', kind: 'change', revision }),
        'Last change entry removed.',
      );
    if (page === 'undo')
      return finish(
        shoppingReducer(state, { type: 'undo', kind: 'payment', revision }),
        'Payment removed.',
      );
    if (page === 'reset')
      return finish(shoppingReducer(state, { type: 'reset', revision }), 'New purchase.');
    switch (selected) {
      case 'Scan returned banknote':
        setScan('change');
        void say(guidedScanInstructions('change'));
        break;
      case 'Enter received change':
        go('change', 'Enter only the additional change received, including coins.');
        break;
      case 'Undo last change':
        go('undoChange');
        break;
      case 'Scan banknote':
        setScan('banknote');
        void say(guidedScanInstructions('banknote'));
        break;
      case 'Scan price tag':
      case 'Scan receipt': {
        const source = selected === 'Scan receipt' ? 'receipt' : 'tag';
        setScan(source);
        void say(guidedScanInstructions(source));
        break;
      }
      case 'Enter price':
      case 'Edit price':
        go('price');
        break;
      case 'Add payment':
        go('payment');
        break;
      case 'Hear totals':
        void say(summary(state) + ' ' + prompt);
        break;
      case 'Undo last payment':
        go('undo');
        break;
      case 'New purchase':
        go('reset');
        break;
      case 'Manual controls':
        controls();
        break;
      case 'Compare products':
        compare();
        break;
      case 'Close Shopping':
        close();
        break;
    }
  }

  if (scan)
    return (
      <PriceScanner
        source={scan}
        videoRef={videoRef}
        say={say}
        guidedHoldMs={longPressMs}
        onCancel={() => {
          setScan(null);
          go('menu', 'Scan cancelled.');
        }}
        onConfirm={(value) => {
          const kind = scan === 'change' ? 'change' : scan === 'banknote' ? 'payment' : 'price';
          const next = confirmScannedAmount(state, kind, value);
          if (next.error) return finish(next, 'Amount could not be added. Check the total.');
          finish(
            next,
            kind === 'price'
              ? 'Price confirmed.'
              : value + ' rupees added as ' + kind + '. Set this note aside.',
          );
        }}
      />
    );

  return (
    <GesturePad
      title={page === 'menu' ? heading : 'Shopping · ' + heading}
      controls={page === 'menu' ? controls : undefined}
      label={label}
      message={message}
      longPressMs={longPressMs}
      say={say}
      move={
        page === 'menu' || entering
          ? (step) => {
              setNotice('');
              setAnnouncement('choice');
              setIndex((index + step + choices.length) % choices.length);
            }
          : undefined
      }
      select={select}
      back={back}
      review={entering ? review : undefined}
    />
  );
}
