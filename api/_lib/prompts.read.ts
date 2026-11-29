/**
 * Read-mode prompt. Owner: Member 2.
 * Bump READ_PROMPT_VERSION on every change so logs and harness results say which prompt produced what.
 *
 * TODO (Member 2):
 *  [ ] iterate using the photo test harness (labels, packaging, signs)
 *  [ ] text in natural reading order; never guess unreadable text
 *  [ ] imageIssue = "no_text_found" when there is no readable text
 */
import { COMMON } from './prompts.common.js';

export const READ_PROMPT_VERSION = 'v0.1';

export function buildReadPrompt(): string {
  return `${COMMON}
Task: read the main text in the image exactly as written, in natural reading order.
Put it in "text". Put a 3-6 word description of what the text is on in "summary". objects = [].
If there is no readable text, set text = null and imageIssue = "no_text_found".`;
}
