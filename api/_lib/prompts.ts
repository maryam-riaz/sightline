/**
 * Prompts sent to Gemini. Owners: Member 1 (describe prompt) · Member 2 (read prompt).
 * Version them (PROMPT_VERSION) so logs and test-harness results say which prompt produced what.
 *
 * v0.2 changes (describe): directions limited to 10-2 (a phone camera sees ~70 degrees, not 180),
 * neutral summary wording (no "You are..."), shorter detailed summary (speed), short object names.
 * The read prompt is unchanged.
 *
 * TODO (Member 1 describe, Member 2 read):
 *  [ ] iterate using the photo test harness (study/prompt-harness/README.md)
 *  [ ] keep objects relevant to navigation/finding things; skip trivia (wall colour etc.)
 */
import type { Detail, Mode } from '../../shared/schemas.js';

export const PROMPT_VERSION = 'v0.2';

const COMMON = `You are the eyes of a blind person holding a phone camera indoors.
Return ONLY JSON matching the given schema.
Use confidence "low" for anything you are not sure about. Never guess text you cannot read.
If the image is too dark, blurry, or shows nothing useful, set imageIssue accordingly.`;

/** Describe-mode rules: where things are, relative to the camera. */
const DIRECTIONS = `Direction is a clock position relative to the camera. The photo only covers about 70 degrees, so use ONLY these values:
10 = far left edge of the photo, 11 = left, 12 = centre, 1 = right, 2 = far right edge.
Never use 3 to 9: nothing in the photo is beside or behind the person.
Give each object its own direction. Use the same number for two objects only if they are really in the same place.
Distance: near (within arm's reach), medium (a few steps), far (across the room), unknown.`;

export function buildPrompt(mode: Mode, detail: Detail): string {
  if (mode === 'read') {
    return `${COMMON}
Directions are clock positions relative to the camera: 12 = straight ahead, 3 = right, 9 = left.
Task: read the main text in the image exactly as written, in natural reading order.
Put it in "text". Put a 3-6 word description of what the text is on in "summary". objects = [].
If there is no readable text, set text = null and imageIssue = "no_text_found".`;
  }
  const max = detail === 'short' ? 3 : 6;
  return `${COMMON}
${DIRECTIONS}
Task: describe the scene.
"summary" = one sentence (${detail === 'short' ? 'max 10 words' : 'max 18 words'}) that starts with the place or main thing, for example "Cluttered desk with a laptop and papers." Do not say "you", "I" or "there is".
"objects" = the ${max} most useful objects for finding things or moving safely, most important first. Name each in 1 to 3 words.
text = null unless there is an important sign.`;
}