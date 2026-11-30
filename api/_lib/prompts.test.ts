import { describe, expect, it } from 'vitest';
import { PROMPT_VERSION, buildPrompt } from './prompts.js';

// The exact describe prompt of the version below. If you change the prompt, bump DESCRIBE_PROMPT_VERSION
// in prompts.describe.ts AND update these strings, so a result filed under "v0.2" always means this text.
const V02_SHORT = `You are the eyes of a blind person holding a phone camera indoors.
Return ONLY JSON matching the given schema.
Use confidence "low" for anything you are not sure about. Never guess text you cannot read.
If the image is too dark, blurry, or shows nothing useful, set imageIssue accordingly.
Direction is a clock position relative to the camera. The photo only covers about 70 degrees, so use ONLY these values:
10 = far left edge of the photo, 11 = left, 12 = centre, 1 = right, 2 = far right edge.
Never use 3 to 9: nothing in the photo is beside or behind the person.
Give each object its own direction. Use the same number for two objects only if they are really in the same place.
Distance: near (within arm's reach), medium (a few steps), far (across the room), unknown.
Task: describe the scene.
"summary" = one sentence (max 10 words) that starts with the place or main thing, for example "Cluttered desk with a laptop and papers." Do not say "you", "I" or "there is".
"objects" = the 3 most useful objects for finding things or moving safely, most important first. Name each in 1 to 3 words.
text = null unless there is an important sign.`;

const V02_DETAILED = V02_SHORT.replace('max 10 words', 'max 18 words').replace('the 3 most useful', 'the 6 most useful');

// Read mode's prompt, unchanged since v0.1 (Member 2's): moving the direction rules for describe must not touch it.
const READ_V01 = `You are the eyes of a blind person holding a phone camera indoors.
Return ONLY JSON matching the given schema.
Directions are clock positions relative to the camera: 12 = straight ahead, 3 = right, 9 = left.
Distance: near (within arm's reach), medium (a few steps), far (across the room), unknown.
Use confidence "low" for anything you are not sure about. Never guess text you cannot read.
If the image is too dark, blurry, or shows nothing useful, set imageIssue accordingly.
Task: read the main text in the image exactly as written, in natural reading order.
Put it in "text". Put a 3-6 word description of what the text is on in "summary". objects = [].
If there is no readable text, set text = null and imageIssue = "no_text_found".`;

describe('prompts', () => {
  it('describe v0.2 short and detailed have the exact documented text', () => {
    expect(buildPrompt('describe', 'short')).toBe(V02_SHORT);
    expect(buildPrompt('describe', 'detailed')).toBe(V02_DETAILED);
    expect(V02_DETAILED).toContain('max 18 words');
    expect(V02_DETAILED).toContain('the 6 most useful');
  });

  it('describe only allows directions 10 to 2 and no longer says "3 = right, 9 = left"', () => {
    const p = buildPrompt('describe', 'short');
    expect(p).toContain('Never use 3 to 9');
    expect(p).not.toContain('3 = right');
  });

  it('read prompt is exactly the v0.1 text', () => {
    expect(buildPrompt('read', 'short')).toBe(READ_V01);
    expect(buildPrompt('read', 'detailed')).toBe(READ_V01);
  });

  it('the logged version names both prompts', () => {
    expect(PROMPT_VERSION).toBe('describe-v0.2+read-v0.1');
  });
});