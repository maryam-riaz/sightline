import { expect, it } from 'vitest';
import { describe, report, retake } from './description';
const shirt = {
  itemType: 'shirt',
  pattern: 'striped',
  colors: ['blue', 'white'],
  colorUncertain: false,
};
const trousers = {
  itemType: 'trousers',
  pattern: 'plain',
  colors: ['blue'],
  colorUncertain: false,
};
const scan = { garment: shirt, issue: null, confidence: 'high' } as const;
it.each([
  ['multiple', 'Separate'],
  ['cropped', 'farther'],
  ['lighting', 'brighter'],
  ['background', 'plain'],
  ['blurred', 'steady'],
  ['missing', 'flat'],
] as const)('advises a retake for %s even if there are garment fields', (issue, hint) => {
  expect(retake({ ...scan, issue })).toContain(hint);
});
it('describes one item without a second scan', () => {
  expect(retake(scan)).toBeNull();
  expect(describe('A', shirt)).toContain('shirt, striped. Colors: blue, white');
});
it('rejects low confidence or missing type and asks for light without colors', () => {
  expect(retake({ ...scan, confidence: 'low' })).toBeTruthy();
  expect(retake({ ...scan, garment: { ...shirt, itemType: null } })).toBeTruthy();
  expect(retake({ ...scan, garment: { ...shirt, colors: [] } })).toContain('lighting');
});
it('keeps patterns separate and does not guess an unclear pattern', () => {
  expect(report(2, shirt, trousers)).toBe('A: striped. B: plain.');
  expect(report(2, shirt, { ...trousers, pattern: null })).toContain('B: pattern unclear');
});
it('qualifies similar colors in poor lighting', () => {
  expect(report(1, shirt, trousers)).toContain('Shades may differ');
  const result = report(1, { ...shirt, colorUncertain: true }, trousers);
  expect(result).toContain('possibly blue');
  expect(result).not.toContain('Same');
});
