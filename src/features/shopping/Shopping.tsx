import { Clothing } from '../clothing/Clothing';
import { Compare } from '../compare/Compare';
import { type ScanSource, PriceScanner, scanInstructions } from './PriceScanner';
import { GuidedShopping } from './GuidedShopping';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Say } from '../../output/say';
import { unlockSpeech } from '../../output/speech';
import {
  changeReport,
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

function spokenBalance(purchase: Purchase, suggestVerification = true) {
  const { paid, expected } = summarizePurchase(purchase);
  const balance = balanceText(purchase, (value) => value + ' rupees');
  const hint =
    suggestVerification && expected && !purchase.receivedChange.length
      ? ' Choose Verify change to count what you receive.'
      : '';
  return 'Paid ' + paid + ' rupees. ' + balance + '. ' + changeReport(purchase) + hint;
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
  const [tool, setTool] = useState<'compare' | 'clothing' | null>(null);
  const Scanner = tool === 'clothing' ? Clothing : Compare;
  const [scanning, setScanning] = useState<ScanSource | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState(initialShoppingState);
  const [draft, setDraft] = useState('');
  const [editingPrice, setEditingPrice] = useState(false);
  const [checking, setChecking] = useState(false);
  const [resetting, setResetting] = useState(false);
  const { purchase, pending, revision } = state;
  const { price, payments } = purchase;
  const { paid, expected } = summarizePurchase(purchase);
  const lastChange = purchase.receivedChange.at(-1);
  const kind = price === null || editingPrice ? 'price' : checking ? 'change' : 'payment';
  const last = payments.at(-1);
  const error =
    state.error === 'totalTooLarge'
      ? 'The total is too large. Check the amount.'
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
          : spokenBalance(purchase)),
    );
  }

  function startScan(source: ScanSource) {
    setScanning(source);
    void say(scanInstructions[source]);
  }

  function confirmScan(amount: number) {
    const next = confirmScannedAmount(state, kind, amount);
    setState(next);
    setScanning(null);
    setEditingPrice(false);
    setDraft('');
    if (next.error) {
      void say('Amount could not be added. Check the total.');
      return;
    }
    if (kind !== 'price') {
      void say(
        amount +
          ' rupees added as ' +
          kind +
          '. Set this note aside. ' +
          spokenBalance(next.purchase),
      );
      return;
    }
    void say(
      'Price confirmed. ' +
        amount +
        ' rupees. ' +
        (payments.length
          ? spokenBalance(next.purchase)
          : 'Scan one banknote or enter the payment amount.'),
    );
  }

  function cancelEntry() {
    setChecking(false);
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
          ? 'Total too large.'
          : 'Enter a positive whole number of rupees.',
      );
    }
  }

  function apply(action: 'confirm' | 'undo' | 'reset', undoKind: 'payment' | 'change' = 'payment') {
    if (action === 'reset') setChecking(false);
    const next = shoppingReducer(
      state,
      action === 'undo' ? { type: 'undo', kind: undoKind, revision } : { type: action, revision },
    );
    setState(next);
    setEditingPrice(false);
    setResetting(false);
    setDraft('');
    const feedback = action === 'undo' ? 'Last ' + undoKind + ' removed. ' : '';
    void say(
      action === 'reset'
        ? 'New purchase. Scan or enter the price.'
        : feedback + spokenBalance(next.purchase, !checking),
    );
  }

  return (
    <>
      {available && (
        <div className="mode-tools">
          {(['compare', 'clothing'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className="shop-open"
              aria-haspopup="dialog"
              onClick={() => {
                unlockSpeech();
                setTool(mode);
                onGuide();
              }}
            >
              {mode === 'compare' ? 'Compare' : 'Clothing'}
            </button>
          ))}
          <button type="button" className="shop-open" aria-haspopup="dialog" onClick={open}>
            Shopping
          </button>
        </div>
      )}
      <dialog
        ref={dialog}
        className={'shop' + (large ? ' shop-large' : '') + (guided ? ' shop-guided' : '')}
        aria-label={
          tool === 'clothing'
            ? 'Clothing'
            : tool
              ? 'Compare products'
              : guided
                ? 'Shopping'
                : undefined
        }
        aria-labelledby={guided ? undefined : 'shop-title'}
        onClose={() => {
          setTool(null);
          cancelEntry();
          onClose();
        }}
      >
        {tool ? (
          <Scanner
            videoRef={videoRef}
            say={say}
            longPressMs={longPressMs}
            close={() => dialog.current?.close()}
          />
        ) : guided ? (
          <GuidedShopping
            compare={() => setTool('compare')}
            clothing={() => setTool('clothing')}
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
                    scanning === 'change'
                      ? 'Scan cancelled. No change added.'
                      : scanning === 'banknote'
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
                  {lastChange !== undefined && <strong>{changeReport(purchase, rupees)}</strong>}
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
                    {kind === 'payment' && expected !== null && (
                      <button
                        type="button"
                        className="shop-primary"
                        onClick={() => {
                          setDraft('');
                          setState(shoppingReducer(state, { type: 'cancel', revision }));
                          setChecking(true);
                          void say(
                            spokenBalance(purchase, false) +
                              ' Scan one returned note or enter additional change, including coins.',
                          );
                        }}
                      >
                        Verify change
                      </button>
                    )}
                    {kind === 'change' && (
                      <>
                        <button
                          type="button"
                          className="shop-primary"
                          onClick={() => startScan('change')}
                        >
                          Scan returned banknote
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            cancelEntry();
                            void say('Back to payments. ' + spokenBalance(purchase));
                          }}
                        >
                          Back to payments
                        </button>
                      </>
                    )}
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
                      {kind === 'change'
                        ? 'Add received change or coins'
                        : kind === 'price'
                          ? 'Purchase price'
                          : 'Add payment'}{' '}
                      (PKR)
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
                    {lastChange !== undefined && (
                      <button onClick={() => apply('undo', 'change')}>
                        Undo last change ({rupees(lastChange)})
                      </button>
                    )}
                    {!checking && last !== undefined && (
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
