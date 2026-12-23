import { type ScanSource, PriceScanner, scanInstructions } from './PriceScanner';
import { GuidedShopping } from './GuidedShopping';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Say } from '../../output/say';
import { unlockSpeech } from '../../output/speech';
import {
  initialShoppingState,
  confirmScannedAmount,
  shoppingReducer,
  summarizePurchase,
  type Purchase,
} from './money';
import './shopping.css';

function rupees(value: number) {
  return 'Rs ' + value.toLocaleString('en-PK');
}

function balanceText(purchase: Purchase, format = rupees) {
  const { stillDue, expected } = summarizePurchase(purchase);
  if (stillDue === null) return 'Scan or enter the price.';
  if (stillDue > 0) return format(stillDue) + ' still due';
  if (!expected) return 'Paid in full. No change due.';
  return format(expected) + ' expected change';
}

interface ShoppingProps {
  guided: boolean;
  longPressMs: number;
  onGuide: () => void;
  videoRef: RefObject<HTMLVideoElement | null>;
  available: boolean;
  large: boolean;
  say: Say;
  onClose: () => void;
}

export function Shopping({
  guided,
  longPressMs,
  onGuide,
  videoRef,
  available,
  large,
  say,
  onClose,
}: ShoppingProps) {
  const [scanning, setScanning] = useState<ScanSource | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState(initialShoppingState);
  const [draft, setDraft] = useState('');
  const [editingPrice, setEditingPrice] = useState(false);
  const [resetting, setResetting] = useState(false);
  const { purchase, pending, revision } = state;
  const { price, payments } = purchase;
  const { paid } = summarizePurchase(purchase);
  const kind = price === null || editingPrice ? 'price' : 'payment';
  const last = payments.at(-1);
  const error =
    state.error === 'totalTooLarge'
      ? 'The payment total is too large. Check the amount.'
      : state.error
        ? 'Enter a positive whole number of rupees using digits only.'
        : '';

  useEffect(() => {
    if (guided && !dialog.current?.open) dialog.current?.showModal();
  }, [guided]);

  function open() {
    unlockSpeech();
    dialog.current?.showModal();
    void say(
      'Shopping. For spoken menus, choose Gesture navigation. ' +
        (price === null
          ? 'Choose scan price tag or scan receipt, or enter a price manually.'
          : balanceText(purchase, (value) => value + ' rupees')),
    );
  }

  function startScan(source: ScanSource) {
    setScanning(source);
    void say(scanInstructions[source]);
  }

  function confirmScan(amount: number) {
    const payment = scanning === 'banknote';
    const next = confirmScannedAmount(state, payment ? 'payment' : 'price', amount);
    setState(next);
    setScanning(null);
    setEditingPrice(false);
    setDraft('');
    if (next.error) {
      void say('Payment could not be added. Check the total.');
      return;
    }
    if (payment) {
      void say(
        amount +
          ' rupees added. Set this note aside. Paid ' +
          summarizePurchase(next.purchase).paid +
          ' rupees. ' +
          balanceText(next.purchase, (value) => value + ' rupees'),
      );
      return;
    }
    void say(
      'Price confirmed. ' +
        amount +
        ' rupees. ' +
        (payments.length
          ? balanceText(next.purchase, (value) => value + ' rupees')
          : 'Scan one banknote or enter the payment amount.'),
    );
  }

  function cancelEntry() {
    setScanning(null);
    setDraft('');
    setEditingPrice(false);
    setResetting(false);
    setState(shoppingReducer(state, { type: 'cancel', revision }));
  }

  function review() {
    const next = shoppingReducer(state, { type: 'propose', kind, input: draft, revision });
    setState(next);
    if (next.pending) {
      void say('Confirm ' + kind + ' of ' + next.pending.amount + ' rupees.');
    } else {
      input.current?.focus();
      void say(
        next.error === 'totalTooLarge'
          ? 'Payment total too large.'
          : 'Enter a positive whole number of rupees.',
      );
    }
  }

  function apply(action: 'confirm' | 'undo' | 'reset') {
    const next = shoppingReducer(
      state,
      action === 'undo' ? { type: 'undo', kind: 'payment', revision } : { type: action, revision },
    );
    setState(next);
    setEditingPrice(false);
    setResetting(false);
    setDraft('');
    const summary = summarizePurchase(next.purchase);
    void say(
      action === 'reset'
        ? 'New purchase. Scan or enter the price.'
        : 'Paid ' +
            summary.paid +
            ' rupees. ' +
            balanceText(next.purchase, (value) => value + ' rupees'),
    );
  }

  return (
    <>
      {available && (
        <button type="button" className="shop-open" aria-haspopup="dialog" onClick={open}>
          Shopping
        </button>
      )}
      <dialog
        ref={dialog}
        className={'shop' + (large ? ' shop-large' : '') + (guided ? ' shop-guided' : '')}
        aria-label={guided ? 'Shopping' : undefined}
        aria-labelledby={guided ? undefined : 'shop-title'}
        onClose={() => {
          cancelEntry();
          onClose();
        }}
      >
        {guided ? (
          <GuidedShopping
            state={state}
            update={setState}
            longPressMs={longPressMs}
            say={say}
            videoRef={videoRef}
            close={() => dialog.current?.close()}
          />
        ) : (
          <>
            <header>
              <h1 id="shop-title">Shopping</h1>
              <button type="button" onClick={() => dialog.current?.close()}>
                Close
              </button>
            </header>
            {scanning ? (
              <PriceScanner
                source={scanning}
                videoRef={videoRef}
                say={say}
                onConfirm={confirmScan}
                onCancel={() => {
                  setScanning(null);
                  void say(
                    scanning === 'banknote'
                      ? 'Scan cancelled. Payment unchanged.'
                      : 'Scan cancelled. Choose a scan or enter the price.',
                  );
                }}
              />
            ) : (
              <>
                {!pending && !resetting && (
                  <button
                    className="shop-guide-link"
                    onClick={() => {
                      cancelEntry();
                      onGuide();
                    }}
                  >
                    Gesture navigation
                  </button>
                )}
                <section aria-label="Current purchase" aria-live="polite" aria-atomic="true">
                  <dl>
                    <div>
                      <dt>Price</dt>
                      <dd>{price === null ? 'Not set' : rupees(price)}</dd>
                    </div>
                    <div>
                      <dt>Paid</dt>
                      <dd>{rupees(paid)}</dd>
                    </div>
                  </dl>
                  <strong>{balanceText(purchase)}</strong>
                </section>
                {resetting ? (
                  <div className="shop-entry">
                    <h2>Clear this purchase?</h2>
                    <button autoFocus onClick={() => setResetting(false)}>
                      Keep purchase
                    </button>
                    <button onClick={() => apply('reset')}>Clear and start over</button>
                  </div>
                ) : pending ? (
                  <div className="shop-entry">
                    <h2>
                      Confirm {kind} of {rupees(pending.amount)}?
                    </h2>
                    <button autoFocus className="shop-primary" onClick={() => apply('confirm')}>
                      Confirm {kind}
                    </button>
                    <button
                      onClick={() => setState(shoppingReducer(state, { type: 'cancel', revision }))}
                    >
                      Edit amount
                    </button>
                    <button onClick={cancelEntry}>Cancel</button>
                  </div>
                ) : (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      review();
                    }}
                  >
                    {kind === 'payment' && (
                      <button
                        type="button"
                        className="shop-primary"
                        onClick={() => startScan('banknote')}
                      >
                        Scan banknote
                      </button>
                    )}
                    {kind === 'price' && (
                      <>
                        <button
                          type="button"
                          className="shop-primary"
                          onClick={() => startScan('tag')}
                        >
                          Scan price tag
                        </button>
                        <button type="button" onClick={() => startScan('receipt')}>
                          Scan receipt
                        </button>
                      </>
                    )}
                    <label htmlFor="shop-input">
                      {kind === 'price' ? 'Purchase price' : 'Add payment'} (PKR)
                    </label>
                    <input
                      ref={input}
                      id="shop-input"
                      inputMode="numeric"
                      autoComplete="off"
                      value={draft}
                      aria-invalid={!!error}
                      aria-describedby="shop-help"
                      onChange={(event) => {
                        setDraft(event.target.value);
                        if (state.error)
                          setState(shoppingReducer(state, { type: 'cancel', revision }));
                      }}
                    />
                    <div id="shop-help" role="status">
                      {error || 'Enter whole rupees.'}
                    </div>
                    <button className="shop-primary" type="submit">
                      Review {kind}
                    </button>
                    {editingPrice && (
                      <button type="button" onClick={cancelEntry}>
                        Cancel edit
                      </button>
                    )}
                  </form>
                )}
                {price !== null && !pending && !resetting && !editingPrice && (
                  <div className="shop-actions">
                    {last !== undefined && (
                      <button onClick={() => apply('undo')}>
                        Undo last payment ({rupees(last)})
                      </button>
                    )}
                    <button
                      onClick={() => {
                        cancelEntry();
                        setDraft(String(price));
                        setEditingPrice(true);
                        input.current?.focus();
                        void say('Edit purchase price.');
                      }}
                    >
                      Edit price
                    </button>
                    <button
                      onClick={() => {
                        setResetting(true);
                        void say('Clear this purchase?');
                      }}
                    >
                      New purchase
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
