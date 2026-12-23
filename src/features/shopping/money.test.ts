import { describe, expect, it } from 'vitest';
import {
  changeReport,
  confirmScannedAmount,
  initialShoppingState,
  parseRupees,
  shoppingReducer,
  summarizePurchase,
  type CashEntry,
  type ShoppingState,
} from './money';

function propose(state: ShoppingState, kind: CashEntry['kind'], input: string) {
  return shoppingReducer(state, { type: 'propose', kind, input, revision: state.revision });
}

function enter(state: ShoppingState, kind: CashEntry['kind'], input: string) {
  const proposed = propose(state, kind, input);
  expect(proposed.error).toBeNull();
  return shoppingReducer(proposed, { type: 'confirm', revision: proposed.revision });
}

describe('whole PKR input', () => {
  it('accepts digits with outer whitespace', () => {
    expect(parseRupees(' 00370 ')).toBe(370);
  });

  it.each(['', ' ', '0', '-50', '1.50', '5e2', 'Rs 50', '9007199254740992'])(
    'rejects %j',
    (input) => {
      expect(parseRupees(input)).toBeNull();
    },
  );
});

describe('shopping cash workflow', () => {
  const priced = enter(initialShoppingState, 'price', '370');
  const paid = enter(priced, 'payment', '500');

  it('keeps unknown amounts distinct from exact payment', () => {
    expect(summarizePurchase(initialShoppingState.purchase)).toMatchObject({
      expected: null,
      stillDue: null,
    });
    const partial = enter(priced, 'payment', '200');
    expect(summarizePurchase(partial.purchase)).toMatchObject({ stillDue: 170, expected: null });
    const exact = enter(partial, 'payment', '170');
    expect(summarizePurchase(exact.purchase)).toMatchObject({ stillDue: 0, expected: 0 });
  });

  it('requires a price and sufficient payment before counting change', () => {
    expect(propose(initialShoppingState, 'payment', '1').error).toBe('priceRequired');
    expect(propose(priced, 'change', '10').error).toBe('paymentIncomplete');
  });

  it('checks short, exact and excess change and undoes the last returned amount', () => {
    const short = enter(paid, 'change', '100');
    expect(summarizePurchase(short.purchase)).toMatchObject({
      paid: 500,
      expected: 130,
      changeShort: 30,
    });
    const exact = enter(short, 'change', '30');
    expect(summarizePurchase(exact.purchase)).toMatchObject({ changeShort: 0, changeExtra: 0 });
    const extra = enter(exact, 'change', '10');
    expect(summarizePurchase(extra.purchase).changeExtra).toBe(10);
    const corrected = shoppingReducer(extra, {
      type: 'undo',
      kind: 'change',
      revision: extra.revision,
    });
    expect(corrected.purchase).toEqual(exact.purchase);
  });

  it('recomputes after a price correction and payment undo', () => {
    const revised = enter(paid, 'price', '480');
    expect(summarizePurchase(revised.purchase).expected).toBe(20);
    const undone = shoppingReducer(revised, {
      type: 'undo',
      kind: 'payment',
      revision: revised.revision,
    });
    expect(summarizePurchase(undone.purchase).stillDue).toBe(480);
  });

  it('requires confirmation and ignores duplicate callbacks even for equal amounts', () => {
    const pending = propose(priced, 'payment', '500');
    expect(pending.purchase).toEqual(priced.purchase);
    const confirm = { type: 'confirm', revision: pending.revision } as const;
    const confirmed = shoppingReducer(pending, confirm);
    expect(shoppingReducer(confirmed, confirm)).toBe(confirmed);
    const second = propose(confirmed, 'payment', '500');
    expect(shoppingReducer(second, confirm)).toBe(second);
    expect(shoppingReducer(second, { type: 'cancel', revision: second.revision }).purchase).toEqual(
      paid.purchase,
    );
  });

  it('invalidates old scans on reset and discards invalid replacements', () => {
    const bad = propose(propose(paid, 'change', '100'), 'change', '-30');
    expect(bad.pending).toBeNull();
    expect(bad.error).toBe('invalidAmount');
    const reset = shoppingReducer(bad, { type: 'reset', revision: bad.revision });
    expect(reset.purchase).toEqual(initialShoppingState.purchase);
    expect(
      shoppingReducer(reset, { type: 'propose', kind: 'price', input: '370', revision: 0 }),
    ).toBe(reset);
  });

  it('rejects totals that would lose integer precision', () => {
    expect(propose(paid, 'payment', String(Number.MAX_SAFE_INTEGER)).error).toBe('totalTooLarge');
  });
});

describe('received change verification', () => {
  const paid = enter(enter(initialShoppingState, 'price', '370'), 'payment', '500');
  it('combines scanned notes and manually entered coins independently of the payment', () => {
    const first = confirmScannedAmount(paid, 'change', 100);
    expect(changeReport(first.purchase)).toBe('100 rupees received. 30 rupees still missing.');
    const second = confirmScannedAmount(first, 'change', 20);
    const exact = enter(second, 'change', '10');
    expect(changeReport(exact.purchase)).toBe('130 rupees received. Correct change.');
    const extra = confirmScannedAmount(exact, 'change', 50);
    expect(changeReport(extra.purchase)).toBe('180 rupees received. 50 rupees extra.');
    const undo = shoppingReducer(extra, { type: 'undo', kind: 'change', revision: extra.revision });
    expect(undo.purchase).toEqual(exact.purchase);
    expect(undo.purchase.payments).toEqual([500]);
  });
  it('keeps confirmed change through edits and pauses comparison while payment is incomplete', () => {
    const counted = confirmScannedAmount(paid, 'change', 100);
    const edited = enter(counted, 'price', '400');
    expect(changeReport(edited.purchase)).toContain('Correct change');
    const undone = shoppingReducer(edited, {
      type: 'undo',
      kind: 'payment',
      revision: edited.revision,
    });
    expect(changeReport(undone.purchase)).toContain('Finish payment');
    expect(confirmScannedAmount(undone, 'change', 50).error).toBe('paymentIncomplete');
    const reset = shoppingReducer(undone, { type: 'reset', revision: undone.revision });
    expect(changeReport(reset.purchase)).toBe('');
  });
  it('counts only confirmed amounts and reports unexpected change on exact payment', () => {
    const exact = enter(paid, 'price', '500');
    const pending = propose(exact, 'change', '25');
    expect(changeReport(pending.purchase)).toBe('');
    const cancel = shoppingReducer(pending, { type: 'cancel', revision: pending.revision });
    expect(cancel.purchase.receivedChange).toEqual([]);
    expect(changeReport(enter(cancel, 'change', '25').purchase)).toContain('25 rupees extra');
  });
});
