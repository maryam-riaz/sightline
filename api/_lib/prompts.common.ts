/**
 * Prompt rules shared by both modes. Changing this affects Describe (M1) AND Read (M2),
 * so a PR touching this file needs both of them to review.
 *
 * COMMON is what Read uses and is unchanged since v0.1. Describe uses COMMON_CORE (the same text
 * without the direction and distance lines) and gives its own, stricter direction rules in prompts.describe.ts.
 */
const INTRO = `You are the eyes of a blind person holding a phone camera indoors.
Return ONLY JSON matching the given schema.`;

const RULES = `Use confidence "low" for anything you are not sure about. Never guess text you cannot read.
If the image is too dark, blurry, or shows nothing useful, set imageIssue accordingly.`;

/** Rules every prompt needs, without any position wording. */
export const COMMON_CORE = `${INTRO}
${RULES}`;

/** Read mode's shared text: COMMON_CORE plus the general direction and distance lines. */
export const COMMON = `${INTRO}
Directions are clock positions relative to the camera: 12 = straight ahead, 3 = right, 9 = left.
Distance: near (within arm's reach), medium (a few steps), far (across the room), unknown.
${RULES}`;