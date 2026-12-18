/**
 * Read-mode prompt. Owner: Member 2. Tests: prompts.test.ts (exact text).
 * Bump READ_PROMPT_VERSION on every change so logs and harness results say which prompt produced what.
 *
 * v0.3 (after the v0.2 harness run; decisions: DECISIONS.md → Read mode):
 *  - Read only what is visible: never use what the model knows about the product or brand
 *    (v0.2 completed "Knorr Chattpata" and "SINCE 1838" from a cut-off label and invented a price).
 *  - "objects" must be []. (The server also drops them for Read, api/describe.ts.)
 *  - Image quality judged from the photo alone, the same for any length (v0.2 flagged dark/blurry in
 *    Short but not Detailed for the same photo).
 *  - Letters and digits copied exactly; prices, dates, phone numbers, weights, doses digit by digit; an
 *    unclear digit becomes "...". Confidence "low" whenever anything is unclear, cut off or "...".
 *  - [cut off] with an example, and "..." only for unreadable text inside the photo (v0.2 used "..." for
 *    cut-off words and never [cut off]).
 *  - Short: a hard 40-word cap and a fixed order (name, expiry, price, dose/quantity, warnings). A label
 *    such as "Expiry:" is allowed, but the value is copied exactly as printed, never reformatted.
 *    (format.read.ts also caps Short at 40 words, whatever the model returns.)
 *
 * v0.4 (after the v0.3 run: Short still copied labels top to bottom, 142 words on r06, batch codes
 * first on r02):
 *  - The length rule comes first, straight after the task, instead of near the end.
 *  - Short says it is not a copy of the label, and ends with one worked example.
 *  - Everything else is unchanged from v0.3, in the same order, for both lengths.
 *
 * v0.5 (after the v0.4 run: r11 was too dark in Detailed only, r12 flagged in neither length):
 *  - The prompt text is the same as v0.4. What changed is the request: Read asks Gemini for imageIssue
 *    first, before the text (field order in api/_lib/gemini.ts). The version is bumped so harness
 *    results and logs show which runs had the new order.
 * The markers [cut off] and [more] never reach the user: format.read.ts removes them in any spelling.
 * Temperature 0 for Read (api/_lib/gemini.ts): copying text needs no creativity.
 *
 * TODO (Member 2):
 *  [x] run the photo harness on the Read set and compare with v0.3 (DECISIONS.md → v0.4 findings)
 *  [ ] run the harness on v0.5: do r11 and r12 get the same flag in both lengths?
 *  [ ] leave out keyboard keys and screen buttons in Detailed (v0.4 read a laptop keyboard on r06)
 */
import type { Detail } from '../../shared/schemas.js';
import { COMMON_CORE } from './prompts.common.js';

export const READ_PROMPT_VERSION = 'v0.5';

const SHORT = `Length: short. "text" is not a copy of the label from top to bottom: pick the key facts, at most 40 words, in this order: the product or sign name, the expiry or best-before date, the price, the dose, quantity or weight, then warnings and instructions.
You may put a short label before a value ("Expiry:", "Price:", "Dose:"), but copy the value itself exactly as printed. Never reformat or interpret dates or prices.
Leave out batch numbers, manufacturing codes and dates, barcodes, slogans, ingredient lists and nutrition tables.
If you left any readable text out, end "text" with [more].
Example: the back of a packet shows no product name, a line "MFG-21 11 26 B#0588 Rs. 99 EXP-21 11 27" and an ingredient list, so "text" = "Expiry: EXP-21 11 27. Price: Rs. 99. [more]".`;

const DETAILED = `Length: detailed. "text" = all readable text, in natural reading order (top to bottom, left to right).`;

export function buildReadPrompt(detail: Detail): string {
  return `${COMMON_CORE}
Task: read the main text in the image for a blind person.
${detail === 'short' ? SHORT : DETAILED}
Read only what is visible in this photo. Never use what you know about the product, brand or place to add, complete or correct text.
"summary" = what the text is on, 2 to 5 words starting with "a" or "an", for example "a cereal box" or "a door sign".
"objects" must be an empty list: [].
Photo quality: judge imageIssue from the photo alone, before reading, in the same way for any length: "too_dark" if poor light makes any text hard to read, "blurry" if the letters are smeared.
Copy letters and digits exactly as printed. Never complete a word or number that is cut off, hidden or unclear.
Prices, dates, phone numbers, weights and doses: copy them digit by digit, and write ... in place of any digit you cannot read.
Text that runs past the edge of the photo: write the visible part, then [cut off]. Example: only "Knor" is visible at the edge, so write "Knor [cut off]", not "Knorr".
Use ... only for unreadable text inside the photo.
Set confidence "low" if any word or digit is unclear, cut off or replaced with ...
If the photo is too dark or blurry but some text is readable, give that text and also set imageIssue.
If there is no readable text, set text = null and imageIssue = "no_text_found".`;
}
