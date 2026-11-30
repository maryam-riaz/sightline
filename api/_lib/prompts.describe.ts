/**
 * Describe-mode prompt. Owner: Member 1.
 * Bump DESCRIBE_PROMPT_VERSION on every change so logs and harness results say which prompt produced what.
 * (prompts.test.ts holds the exact text of the current version: change it together with the version.)
 *
 * v0.2: directions limited to 10-2 (a phone camera sees about 70 degrees, not 180), each object gets its own
 *       direction, neutral summary wording (no "You are..."), detailed summary 25 -> 18 words, short object names.
 *
 * TODO (Member 1):
 *  [ ] keep objects relevant to navigation/finding things; skip trivia (wall colour etc.)
 *  [ ] rerun the photo harness on the final phone photos (study/prompt-harness/README.md)
 */
import type { Detail } from '../../shared/schemas.js';
import { COMMON_CORE } from './prompts.common.js';

export const DESCRIBE_PROMPT_VERSION = 'v0.2';

/** Where things are, relative to the camera. The photo only covers about 70 degrees: 10 o'clock to 2 o'clock. */
const DIRECTIONS = `Direction is a clock position relative to the camera. The photo only covers about 70 degrees, so use ONLY these values:
10 = far left edge of the photo, 11 = left, 12 = centre, 1 = right, 2 = far right edge.
Never use 3 to 9: nothing in the photo is beside or behind the person.
Give each object its own direction. Use the same number for two objects only if they are really in the same place.
Distance: near (within arm's reach), medium (a few steps), far (across the room), unknown.`;

export function buildDescribePrompt(detail: Detail): string {
  const max = detail === 'short' ? 3 : 6;
  return `${COMMON_CORE}
${DIRECTIONS}
Task: describe the scene.
"summary" = one sentence (${detail === 'short' ? 'max 10 words' : 'max 18 words'}) that starts with the place or main thing, for example "Cluttered desk with a laptop and papers." Do not say "you", "I" or "there is".
"objects" = the ${max} most useful objects for finding things or moving safely, most important first. Name each in 1 to 3 words.
text = null unless there is an important sign.`;
}