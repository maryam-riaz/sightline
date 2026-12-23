import type { Garment } from '../../../shared/clothingSchemas';
import { capitalize } from '../../ai/format.common';

const PATTERN_WORDS: Record<NonNullable<Garment['pattern']>, string> = {
  plain: 'Plain, no pattern.',
  striped: 'Striped.',
  checked: 'Checked.',
  floral: 'Floral pattern.',
  dotted: 'Dotted.',
  printed: 'Printed design.',
  embroidered: 'Embroidered.',
  other: 'It has a pattern.',
};

/** "Long-sleeved shirt. Navy blue, not certain. White. Striped." */
export function describeGarment({ item, colors, pattern, confidence }: Garment): string {
  // One sentence per colour, so "not certain" only covers the colour it belongs to.
  const color = colors
    .map((c) => capitalize(c.certain ? c.name : `${c.name}, not certain`))
    .join('. ');
  const sure = confidence === 'high' ? '' : 'I think this is: ';
  return (
    `${sure}${capitalize(item ?? 'garment')}. ${color || 'Colour unclear'}. ` +
    (pattern ? PATTERN_WORDS[pattern] : 'Pattern unclear.')
  );
}

/** The plain differences only. Whether they go together is the user's choice. */
export function contrast(a: Garment, b: Garment): string {
  const [x, y] = [a.colors[0], b.colors[0]];
  const parts: string[] = [];
  if (x && y) {
    const same = x.name.toLowerCase() === y.name.toLowerCase();
    const unsure = x.certain && y.certain ? '' : ' Colours are not certain in this light.';
    parts.push(
      (same ? `Both are mainly ${x.name}.` : `The main colours are ${x.name} and ${y.name}.`) +
        unsure,
    );
  }
  if (a.pattern && b.pattern)
    parts.push(
      a.pattern !== b.pattern
        ? 'The patterns are different.'
        : a.pattern === 'plain'
          ? 'Both are plain.'
          : 'The patterns are the same type.',
    );
  return parts.join(' ');
}
