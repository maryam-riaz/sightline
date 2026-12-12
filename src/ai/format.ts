/**
 * Turns the structured API response into the sentence the app speaks.
 * Doing this in code (not in the prompt) keeps wording consistent and testable.
 *
 * This file only routes; put wording in the per-mode files:
 *   Describe wording            → format.describe.ts (Member 1)
 *   Read wording, errors        → format.read.ts     (Member 2)
 *   Image-issue advice, helpers → format.common.ts   (M1 + M2 review)
 * isImageAdvice() lives here: it checks the routed result, whichever mode produced it.
 * Tests: format.test.ts.
 */
import { ImageIssueSchema, type DescribeResponse, type Detail } from '../../shared/schemas';
import { formatImageIssue } from './format.common';
import { formatDescribe } from './format.describe';
import { formatRead } from './format.read';

export { formatImageCaution, formatImageIssue } from './format.common';
export { describeObject, formatDescribe } from './format.describe';
export { formatError, formatRead } from './format.read';

export function formatResponse(res: DescribeResponse, detail: Detail): string {
  if (res.mode === 'read') {
    // Unchanged: read mode speaks only the advice when the photo has a problem (Member 2 decides if that should change).
    if (res.imageIssue && res.imageIssue !== 'no_text_found') return formatImageIssue(res.imageIssue);
    return formatRead(res);
  }
  // Describe mode decides for itself whether a flagged photo still deserves a description.
  return formatDescribe(res, detail);
}

/**
 * Every advice sentence for a bad photo, built by formatImageIssue() itself for every ImageIssue in the
 * contract. No copies of the wording here, so a change to it in format.common.ts is picked up.
 */
const IMAGE_ADVICE = new Set(ImageIssueSchema.unwrap().options.map((i) => formatImageIssue(i)));

/**
 * True when the spoken reply is only advice about a bad photo (nothing described, no text read).
 * App.tsx then plays the error cue, as for the on-device image check, instead of the success cue.
 * It checks the final sentence, so it always agrees with each mode's rule for when a flagged photo still
 * gets an answer (a description with a short caution is an answer: success).
 */
export function isImageAdvice(spoken: string): boolean {
  return IMAGE_ADVICE.has(spoken);
}