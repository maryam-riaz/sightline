/**
 * Prompt rules shared by both modes. Changing this affects Describe (M1) AND Read (M2),
 * so a PR touching this file needs both of them to review.
 *
 * Both modes use COMMON_CORE. Describe adds its own direction and distance rules (prompts.describe.ts);
 * Read has none since read-v0.2 (it returns no objects), so the old COMMON with general direction lines is gone.
 */
const INTRO = `You are the eyes of a blind person holding a phone camera indoors.
Return ONLY JSON matching the given schema.`;

const RULES = `Use confidence "low" for anything you are not sure about. Never guess text you cannot read.
If the image is too dark, blurry, or shows nothing useful, set imageIssue accordingly.`;

/** Rules every prompt needs, without any position wording. */
export const COMMON_CORE = `${INTRO}
${RULES}`;