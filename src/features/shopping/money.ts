/** Cash amounts are whole Pakistani rupees. Never round a fractional price. */
export function parseRupees(input: string): number | null {
  const digits = input.trim();
  if (!/^\d+$/.test(digits)) return null;
  const amount = Number(digits);
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export type CashEntry = {
  kind: 'price' | 'payment' | 'change';
  amount: number;
};

export interface Purchase {
  price: number | null;
  payments: readonly number[];
  receivedChange: readonly number[];
}

function total(amounts: readonly number[]) {
  return amounts.reduce((sum, amount) => sum + amount, 0);
}

/** Keep amounts owed and returned separate, including after a price correction. */
export function summarizePurchase(purchase: Purchase) {
  const paid = total(purchase.payments);
  const received = total(purchase.receivedChange);
  const balance = purchase.price === null ? null : paid - purchase.price;
  const expected = balance === null || balance < 0 ? null : balance;
  return {
    paid,
    received,
    stillDue: balance === null ? null : Math.max(0, -balance),
    expected,
    changeShort: expected === null ? null : Math.max(0, expected - received),
    changeExtra: expected === null ? null : Math.max(0, received - expected),
  };
}

export interface ShoppingState {
  purchase: Purchase;
  pending: CashEntry | null;
  error: 'invalidAmount' | 'priceRequired' | 'paymentIncomplete' | 'totalTooLarge' | null;
  // Capture this number when starting a scan. Late callbacks cannot replay a previous action.
  revision: number;
}

export const initialShoppingState: ShoppingState = {
  purchase: { price: null, payments: [], receivedChange: [] },
  pending: null,
  error: null,
  revision: 0,
};

type ShoppingAction = { revision: number } & (
  | { type: 'propose'; kind: CashEntry['kind']; input: string }
  | { type: 'confirm' | 'cancel' | 'reset' }
  | { type: 'undo'; kind: 'payment' | 'change' }
);

export function shoppingReducer(state: ShoppingState, action: ShoppingAction): ShoppingState {
  if (action.revision !== state.revision) return state;
  const { purchase, pending } = state;
  const next: ShoppingState = {
    purchase,
    pending: null,
    error: null,
    revision: state.revision + 1,
  };

  switch (action.type) {
    case 'reset':
      return { ...initialShoppingState, revision: next.revision };
    case 'cancel':
      return next;
    case 'propose': {
      const amount = parseRupees(action.input);
      if (amount === null) return { ...next, error: 'invalidAmount' };
      if (action.kind !== 'price' && purchase.price === null) {
        return { ...next, error: 'priceRequired' };
      }
      const { paid, received, expected } = summarizePurchase(purchase);
      if (action.kind === 'change' && expected === null) {
        return { ...next, error: 'paymentIncomplete' };
      }
      const prior = action.kind === 'payment' ? paid : received;
      if (action.kind !== 'price' && !Number.isSafeInteger(prior + amount)) {
        return { ...next, error: 'totalTooLarge' };
      }
      return { ...next, pending: { kind: action.kind, amount } };
    }
    case 'confirm': {
      if (!pending) return state;
      if (pending.kind === 'price') {
        return { ...next, purchase: { ...purchase, price: pending.amount } };
      }
      const key = pending.kind === 'payment' ? 'payments' : 'receivedChange';
      return { ...next, purchase: { ...purchase, [key]: [...purchase[key], pending.amount] } };
    }
    case 'undo': {
      const key = action.kind === 'payment' ? 'payments' : 'receivedChange';
      return { ...next, purchase: { ...purchase, [key]: purchase[key].slice(0, -1) } };
    }
  }
}

// Both Shopping interfaces call this only after the user confirms a scanned amount.
export function confirmScannedAmount(
  state: ShoppingState,
  kind: CashEntry['kind'],
  amount: number,
) {
  const proposed = shoppingReducer(state, {
    type: 'propose',
    kind,
    input: String(amount),
    revision: state.revision,
  });
  if (!proposed.pending) return proposed;
  return shoppingReducer(proposed, { type: 'confirm', revision: proposed.revision });
}

/** The same comparison is shown in the dialog and spoken in both shopping flows. */
export function changeReport(
  purchase: Purchase,
  format: (value: number) => string = (value) => value + ' rupees',
) {
  const { expected, received, changeShort, changeExtra } = summarizePurchase(purchase);
  if (!received) return '';
  const counted = format(received) + ' received.';
  if (expected === null) return counted + ' Finish payment to check change.';
  if (changeShort) return counted + ' ' + format(changeShort) + ' still missing.';
  if (changeExtra) return counted + ' ' + format(changeExtra) + ' extra.';
  return counted + ' Correct change.';
}
