import type { ClothingFields, Garment } from '../../../shared/clothingSchemas';
import type { Slot } from '../../../shared/productSchemas';

const advice = {
  lighting: 'The colors are unclear. Try brighter, even lighting.',
  cropped: 'Part of the garment is cut off. Move the phone farther away.',
  multiple: 'Several garments are visible. Separate them and show just one.',
  background: 'Move the garment to a plain, contrasting surface.',
  blurred: 'Hold the phone steady and try again.',
  missing: 'No laid-out garment detected. Lay one garment flat.',
};

export function retake({ issue, confidence, garment }: ClothingFields) {
  if (issue) return advice[issue];
  if (confidence !== 'high' || !garment.itemType)
    return 'Garment unclear. Show the whole item on a plain surface.';
  if (!garment.colors.length) return advice.lighting;
  return null;
}
function colors(item: Garment) {
  const names = item.colors.join(', ');
  return item.colorUncertain
    ? 'possibly ' + names + '. Try even daylight to check the color'
    : names;
}
function pattern(item: Garment) {
  return item.pattern ?? 'pattern unclear';
}
export function describe(slot: Slot, item: Garment) {
  return (
    'Garment ' +
    slot +
    '. ' +
    item.itemType +
    ', ' +
    pattern(item) +
    '. Colors: ' +
    colors(item) +
    '. '
  );
}
export const fields = ['Both garments', 'Colors', 'Patterns'] as const;
export function report(index: number, a: Garment, b: Garment) {
  if (index === 1) {
    const same =
      !a.colorUncertain &&
      !b.colorUncertain &&
      a.colors[0].toLowerCase() === b.colors[0].toLowerCase();
    return (
      'A: ' +
      colors(a) +
      '. B: ' +
      colors(b) +
      '. ' +
      (same ? 'Same apparent main color. Shades may differ.' : '')
    );
  }
  if (index === 2) return 'A: ' + pattern(a) + '. B: ' + pattern(b) + '.';
  return describe('A', a) + describe('B', b);
}
