import { describe, it, expect } from 'vitest';
import { report } from './comparison';
const item = { name: 'Juice', price: 'Rs. 150', size: '500 mL', expiry: null, ingredients: null };
describe('Product comparisons', () => {
  it.each([
    ['500 mL', '1 L', 'B contains more'],
    ['1 kg', '999 g', 'A contains more'],
    ['0.5 L', '500 ml', 'Same size'],
    ['1000 g', '1 L', 'Cannot compare'],
    ['2 x 250 g', '500 g', 'Cannot compare'],
    ['0 kg', '500 g', 'Cannot compare'],
  ])('compares %s with %s conservatively', (a, b, result) => {
    expect(report('size', { ...item, size: a }, { ...item, size: b })).toContain(result);
  });
  it('compares pack prices in whole rupees', () => {
    expect(report('price', item, { ...item, price: 'PKR 1,250.00' })).toContain(
      'A costs 1100 rupees less per pack',
    );
  });
  it.each(['$100', '100', 'Rs 4.50'])('does not rank %s', (price) => {
    expect(report('price', item, { ...item, price })).toContain('Only whole PKR');
  });
  it('identifies the missing label', () => {
    expect(report('expiry', item, { ...item, expiry: 'EXP 03/04/27' })).toContain('Retake item A');
  });
  it('warns about partial ingredients', () => {
    expect(report('ingredients', item, item)).toContain('incomplete');
  });
});
