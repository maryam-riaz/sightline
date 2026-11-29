/**
 * Describe-mode prompt. Owner: Member 1.
 * Bump DESCRIBE_PROMPT_VERSION on every change so logs and harness results say which prompt produced what.
 *
 * TODO (Member 1):
 *  [ ] iterate using the photo test harness (study/prompt-harness/README.md)
 *  [ ] make sure the model returns clock directions relative to the CAMERA (12 = straight ahead)
 *  [ ] keep objects relevant to navigation/finding things; skip trivia (wall colour etc.)
 */
import type { Detail } from '../../shared/schemas.js';
import { COMMON } from './prompts.common.js';

export const DESCRIBE_PROMPT_VERSION = 'v0.1';

export function buildDescribePrompt(detail: Detail): string {
  const max = detail === 'short' ? 3 : 6;
  return `${COMMON}
Task: describe the scene. "summary" = one short sentence (${detail === 'short' ? 'max 10 words' : 'max 25 words'}).
"objects" = the ${max} most useful objects for finding things or moving safely, most important first.
text = null unless there is an important sign.`;
}
