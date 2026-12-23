import { useEffect, useState, type RefObject } from 'react';
import type { Say } from '../../output/say';
import { GesturePad } from './GesturePad';
import { type ScanSource, PriceScanner, guidedScanInstructions } from './PriceScanner';
import {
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
  close: () => void;
}

type Page = 'menu' | 'price' | 'payment' | 'confirm' | 'reset' | 'undo';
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
  return 'Price ' + price + ' rupees. Paid ' + paid + ' rupees. ' + balance;
}

export function GuidedShopping({ state, update, say, longPressMs, videoRef, close }: Props) {
  const [page, setPage] = useState<Page>('menu');
  const [scan, setScan] = useState<ScanSource | null>(null);
  const [index, setIndex] = useState(0);
  const [amount, setAmount] = useState('');
  const [announcement, setAnnouncement] = useState<'full' | 'choice' | 'digits'>('full');
  const [notice, setNotice] = useState('');
  const { purchase, revision, pending } = state;
  const last = purchase.payments.at(-1);
  const options = [
    ...(purchase.price === null ? [] : ['Add payment', 'Scan banknote', 'Hear totals']),
    'Scan price tag',
    'Scan receipt',
    purchase.price === null ? 'Enter price' : 'Edit price',
    ...(last === undefined ? [] : ['Undo last payment']),
    ...(purchase.price === null ? [] : ['New purchase']),
    'Close Shopping',
  ];
  const entering = page === 'price' || page === 'payment';
  const choices = entering ? digits : options;
  const selected = choices[index];
  const current = amount ? 'Entered ' + amount.split('').join(' ') + '.' : 'No digits entered.';
  const heading = page === 'menu' ? 'Shopping' : entering ? 'Enter ' + page : 'Review';
  let label = selected;
  let prompt = selected + '. ' + navigation;
  if (page === 'menu' && index === 0) {
    const hint = purchase.price === null ? '' : 'Swipe right to scan a banknote. ';
    prompt = 'Shopping. ' + summary(state) + ' ' + hint + prompt;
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
  } else if (page === 'reset' || page === 'undo') {
    label = page === 'reset' ? 'Clear this purchase' : 'Undo last payment of ' + last + ' rupees';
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
    if (page === 'confirm' && pending && pending.kind !== 'change') {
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
    if (page === 'undo')
      return finish(
        shoppingReducer(state, { type: 'undo', kind: 'payment', revision }),
        'Payment removed.',
      );
    if (page === 'reset')
      return finish(shoppingReducer(state, { type: 'reset', revision }), 'New purchase.');
    switch (selected) {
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
          const payment = scan === 'banknote';
          const next = confirmScannedAmount(state, payment ? 'payment' : 'price', value);
          if (next.error) return finish(next, 'Payment could not be added. Check the total.');
          finish(
            next,
            payment ? value + ' rupees added. Set this note aside.' : 'Price confirmed.',
          );
        }}
      />
    );

  return (
    <GesturePad
      title={heading}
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
      review={review}
    />
  );
}
