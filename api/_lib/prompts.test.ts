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

// The exact read prompt text: v0.4, unchanged in v0.5 (v0.5 only changed the field order in gemini.ts).
// Member 2's. If you change it, bump READ_PROMPT_VERSION in prompts.read.ts
// AND update these strings. No direction or distance lines: Read returns no objects.
function readV04(lengthRule: string): string {
  return `You are the eyes of a blind person holding a phone camera indoors.
Return ONLY JSON matching the given schema.
Use confidence "low" for anything you are not sure about. Never guess text you cannot read.
If the image is too dark, blurry, or shows nothing useful, set imageIssue accordingly.
Task: read the main text in the image for a blind person.
${lengthRule}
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

const SHORT_RULE = `Length: short. "text" is not a copy of the label from top to bottom: pick the key facts, at most 40 words, in this order: the product or sign name, the expiry or best-before date, the price, the dose, quantity or weight, then warnings and instructions.
You may put a short label before a value ("Expiry:", "Price:", "Dose:"), but copy the value itself exactly as printed. Never reformat or interpret dates or prices.
Leave out batch numbers, manufacturing codes and dates, barcodes, slogans, ingredient lists and nutrition tables.
If you left any readable text out, end "text" with [more].
Example: the back of a packet shows no product name, a line "MFG-21 11 26 B#0588 Rs. 99 EXP-21 11 27" and an ingredient list, so "text" = "Expiry: EXP-21 11 27. Price: Rs. 99. [more]".`;
const DETAILED_RULE = `Length: detailed. "text" = all readable text, in natural reading order (top to bottom, left to right).`;

const READ_V04_SHORT = readV04(SHORT_RULE);
const READ_V04_DETAILED = readV04(DETAILED_RULE);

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

  it('read v0.5 short and detailed have the exact documented text (same as v0.4)', () => {
    expect(buildPrompt('read', 'short')).toBe(READ_V04_SHORT);
    expect(buildPrompt('read', 'detailed')).toBe(READ_V04_DETAILED);
  });

  it('read v0.4: the length rule comes first, straight after the task line', () => {
    for (const [detail, start] of [
      ['short', 'Length: short.'],
      ['detailed', 'Length: detailed.'],
    ] as const) {
      const lines = buildPrompt('read', detail).split('\n');
      const task = lines.indexOf('Task: read the main text in the image for a blind person.');
      expect(lines[task + 1].startsWith(start)).toBe(true);
    }
  });

  it('read short: hard 40-word cap, fixed order, labels allowed but values copied exactly', () => {
    const short = buildPrompt('read', 'short');
    expect(short).toContain('"text" is not a copy of the label from top to bottom');
    expect(short).toContain('at most 40 words, in this order: the product or sign name');
    expect(short).toContain('name, the expiry or best-before date, the price, the dose');
    expect(short).toContain('copy the value itself exactly as printed');
    expect(short).toContain('"text" = "Expiry: EXP-21 11 27. Price: Rs. 99. [more]"');
    expect(short).toContain('Never reformat or interpret dates or prices');
    expect(short).toContain('Leave out batch numbers');
    expect(short).toContain('[more]');
  });

  it('read detailed asks for all text in reading order, with no [more] marker or word cap', () => {
    const detailed = buildPrompt('read', 'detailed');
    expect(detailed).toContain('all readable text, in natural reading order');
    expect(detailed).not.toContain('[more]');
    expect(detailed).not.toContain('40 words');
    expect(detailed).not.toContain('Example: the back of a packet');
  });

  it('read, both lengths: only what is visible, digits copied exactly, [cut off] with an example', () => {
    for (const detail of ['short', 'detailed'] as const) {
      const p = buildPrompt('read', detail);
      expect(p).not.toMatch(/clock|Distance:|3 = right/);
      expect(p).toContain('Never use what you know about the product, brand or place');
      expect(p).toContain('Never complete a word or number that is cut off, hidden or unclear');
      expect(p).toContain('copy them digit by digit');
      expect(p).toContain('write "Knor [cut off]", not "Knorr"');
      expect(p).toContain('Use ... only for unreadable text inside the photo');
      expect(p).toContain('"objects" must be an empty list: []');
      expect(p).toContain('what the text is on');
    }
  });

  it('read judges photo quality the same way for both lengths', () => {
    const quality = (p: string) => p.split('\n').find((l) => l.startsWith('Photo quality:'));
    expect(quality(buildPrompt('read', 'short'))).toBeDefined();
    expect(quality(buildPrompt('read', 'short'))).toBe(quality(buildPrompt('read', 'detailed')));
  });

  it('the logged version names both prompts', () => {
    expect(PROMPT_VERSION).toBe('describe-v0.2+read-v0.5');
  });
});
