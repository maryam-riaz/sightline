/**
 * Framing hints: one short camera adjustment, spoken from the user's point of view. Owner: Member 3.
 * Advice after a failed photo is always given. Extra hints on a photo that worked follow the
 * "Extra framing hints" setting.
 */
import type { Framing } from '../../shared/framing';

const HINTS: Record<Framing, string> = {
  hold_still: 'Hold the phone still.',
  add_light: 'Add more light.',
  reduce_glare: 'Tilt the phone slightly to reduce glare.',
  move_back: 'Move the phone back.',
  move_closer: 'Move the phone closer.',
  turn_left: 'Turn the phone slightly left.',
  turn_right: 'Turn the phone slightly right.',
  reframe: 'Point the phone a little to one side.',
};

export function framingHint(framing: Framing | null): string {
  return HINTS[framing ?? 'reframe'];
}

/** How to bring something seen at the edge of the photo to the middle. */
export function centeringHint(position: 'left' | 'center' | 'right'): string {
  return position === 'center' ? '' : `Move the phone ${position} to centre.`;
}
