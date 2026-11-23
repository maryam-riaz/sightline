/**
 * Prompts sent to Gemini. Owners: Member 1 (describe prompt) · Member 2 (read prompt).
 * Version them (PROMPT_VERSION) so logs and test-harness results say which prompt produced what.
 *
 * TODO (Member 1 describe, Member 2 read):
 *  [ ] iterate using the photo test harness (study/prompt-harness/README.md)
 *  [ ] make sure the model returns clock directions relative to the CAMERA (12 = straight ahead)
 *  [ ] keep objects relevant to navigation/finding things; skip trivia (wall colour etc.)
 */
import type { Detail, Mode } from '../../shared/schemas.js';

export const PROMPT_VERSION = 'v0.1';

const COMMON = `You are the eyes of a blind person holding a phone camera indoors.
Return ONLY JSON matching the given schema.
Directions are clock positions relative to the camera: 12 = straight ahead, 3 = right, 9 = left.
Distance: near (within arm's reach), medium (a few steps), far (across the room), unknown.
Use confidence "low" for anything you are not sure about. Never guess text you cannot read.
If the image is too dark, blurry, or shows nothing useful, set imageIssue accordingly.`;

export function buildPrompt(mode: Mode, detail: Detail): string {
  if (mode === 'read') {
    return `${COMMON}
Task: read the main text in the image exactly as written, in natural reading order.
Put it in "text". Put a 3-6 word description of what the text is on in "summary". objects = [].
If there is no readable text, set text = null and imageIssue = "no_text_found".`;
  }
  const max = detail === 'short' ? 3 : 6;
  return `${COMMON}
Task: describe the scene. "summary" = one short sentence (${detail === 'short' ? 'max 10 words' : 'max 25 words'}).
"objects" = the ${max} most useful objects for finding things or moving safely, most important first.
text = null unless there is an important sign.`;
}
