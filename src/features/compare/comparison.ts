import type { Product, Slot } from '../../../shared/productSchemas';
import { printedRupees } from '../../../shared/priceSchemas';

export const fields = ['size', 'price', 'name', 'expiry', 'ingredients'] as const;
export type Field = (typeof fields)[number];

// Compare exact thousandths of grams or millilitres. Reject ranges and multipacks.
function measure(value: string) {
  const parts = /^(\d+)(?:\.(\d{1,3}))?\s*(kg|g|ml|l)$/i.exec(value);
  if (!parts) return null;
  const unit = parts[3].toLowerCase();
  const amount =
    (Number(parts[1]) * 1000 + Number((parts[2] ?? '').padEnd(3, '0'))) *
    (unit === 'kg' || unit === 'l' ? 1000 : 1);
  return Number.isSafeInteger(amount) && amount > 0
    ? { amount, kind: unit.endsWith('g') ? 'mass' : 'volume' }
    : null;
}
function price(value: string) {
  const match = /^(?:PKR|Rs\.?)\s*([\d,.]+)$/i.exec(value);
  return printedRupees(match?.[1] ?? null);
}

export function report(field: Field, a: Product, b: Product) {
  const x = a[field],
    y = b[field];
  const read = 'A: ' + (x ?? 'unclear') + '. B: ' + (y ?? 'unclear') + '. ';
  const warning = field === 'ingredients' ? 'Ingredient lists may be incomplete. ' : '';
  if (!x || !y)
    return (
      warning +
      read +
      'Retake ' +
      (!x && !y ? 'both items' : !x ? 'item A' : 'item B') +
      ' to check ' +
      field +
      '.'
    );
  if (field === 'size') {
    const left = measure(x),
      right = measure(y);
    if (!left || !right || left.kind !== right.kind) return read + 'Cannot compare these units.';
    return (
      read +
      (left.amount === right.amount
        ? 'Same size.'
        : (left.amount > right.amount ? 'A' : 'B') + ' contains more.')
    );
  }
  if (field === 'price') {
    const left = price(x),
      right = price(y);
    if (!left || !right) return read + 'Only whole PKR pack prices can be compared.';
    return (
      read +
      (left === right
        ? 'Same price.'
        : (left < right ? 'A' : 'B') +
          ' costs ' +
          Math.abs(left - right) +
          ' rupees less per pack.')
    );
  }
  return warning + read + (field === 'expiry' ? 'Dates read as printed.' : '');
}
export function review(slot: Slot, product: Product) {
  return (
    'Item ' +
    slot +
    '. ' +
    fields
      .filter((f) => f !== 'ingredients')
      .map((f) => f + ' ' + (product[f] ?? 'unclear'))
      .join('. ') +
    '. ' +
    (product.ingredients ? 'Ingredients available. ' : '')
  );
}
