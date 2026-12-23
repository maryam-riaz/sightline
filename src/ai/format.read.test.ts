import { describe, expect, it } from 'vitest';
import { mockDescribeResponse } from '../../shared/mock';
import type { DescribeResponse } from '../../shared/schemas';
import { formatImageCaution, formatImageIssue } from './format.common';
import {
  capWords,
  formatRead,
  parseReadText,
  READ_CUT_OFF,
  READ_MORE,
  SHORT_MAX_WORDS,
} from './format.read';
import { formatResponse, isImageAdvice } from './format';

/** A Read reply: the mock (summary "A cereal box.", high confidence), changed by `change`. */
const reply = (change: Partial<DescribeResponse> = {}): DescribeResponse => ({
  ...mockDescribeResponse('r1', 'read', 'short'),
  ...change,
});

describe('formatRead: what the text is on', () => {
  it('starts with what the text is on', () => {
    expect(formatRead(reply())).toBe(
      'On a cereal box: Honey Oat Crunch. Net weight 500 grams. Best before March 2027.',
    );
  });

  it('adds "a" or "an" when the summary has no article', () => {
    expect(formatRead(reply({ summary: 'door sign', text: 'EXIT' }))).toBe('On a door sign: EXIT.');
    expect(formatRead(reply({ summary: 'Egg box', text: '6 eggs' }))).toBe(
      'On an Egg box: 6 eggs.',
    );
  });

  it('leaves it out when the summary is empty or is a long description', () => {
    expect(formatRead(reply({ summary: '', text: 'EXIT' }))).toBe('EXIT.');
    const long = 'A large blue box of cereal on a wooden kitchen table near a window';
    expect(formatRead(reply({ summary: long, text: 'EXIT' }))).toBe('EXIT.');
  });
});

describe('formatRead: unsure, cut off, more', () => {
  it('says "I think it says" when the AI is unsure', () => {
    expect(formatRead(reply({ confidence: 'low', text: 'Honey Oat' }))).toBe(
      'On a cereal box, I think it says: Honey Oat.',
    );
    expect(formatRead(reply({ summary: '', confidence: 'low', text: 'EXIT' }))).toBe(
      'I think it says: EXIT.',
    );
  });

  it('says when text is cut off, without speaking the marker', () => {
    const text = formatRead(reply({ confidence: 'low', text: 'Best before 12 Mar [cut off]' }));
    expect(text).toBe(`On a cereal box, I think it says: Best before 12 Mar. ${READ_CUT_OFF}`);
  });

  it('says when there is more text (short mode left some out)', () => {
    const text = formatRead(reply({ text: 'Honey Oat Crunch. 500 g. [more]' }));
    expect(text).toBe(`On a cereal box: Honey Oat Crunch. 500 g. ${READ_MORE}`);
  });
});

describe('formatRead: photo problems', () => {
  it('dark or blurry photo with some text: the text, hedged, then the caution', () => {
    const dark = formatRead(reply({ imageIssue: 'too_dark', text: 'Honey Oat' }));
    expect(dark).toBe(
      `On a cereal box, I think it says: Honey Oat. ${formatImageCaution('too_dark')}`,
    );
    const blurry = formatRead(reply({ imageIssue: 'blurry', text: 'Honey Oat' }));
    expect(blurry).toBe(
      `On a cereal box, I think it says: Honey Oat. ${formatImageCaution('blurry')}`,
    );
  });

  it('no text: only the advice, for the photo’s own problem if it had one', () => {
    const noText = formatImageIssue('no_text_found');
    expect(formatRead(reply({ text: null, imageIssue: 'no_text_found' }))).toBe(noText);
    expect(formatRead(reply({ text: null, imageIssue: null }))).toBe(noText);
    expect(formatRead(reply({ text: '   ', imageIssue: null }))).toBe(noText);
    expect(formatRead(reply({ text: '[cut off] ...', imageIssue: null }))).toBe(noText);
    expect(formatRead(reply({ text: 'EXIT', imageIssue: 'no_text_found' }))).toBe(noText);
    expect(formatRead(reply({ text: null, imageIssue: 'too_dark' }))).toBe(
      formatImageIssue('too_dark'),
    );
    expect(formatRead(reply({ text: null, imageIssue: 'blurry' }))).toBe(
      formatImageIssue('blurry'),
    );
  });

  it('cue: advice alone is a photo problem (error cue); text with a caution is an answer', () => {
    expect(
      isImageAdvice(formatResponse(reply({ text: null, imageIssue: 'too_dark' }), 'short')),
    ).toBe(true);
    expect(isImageAdvice(formatResponse(reply({ imageIssue: 'blurry' }), 'short'))).toBe(false);
  });
});

describe('parseReadText: markers are never spoken', () => {
  it.each([
    ['[cut off]', 'cutOff'],
    ['[Cut off]', 'cutOff'],
    ['[cut-off]', 'cutOff'],
    ['[CUTOFF]', 'cutOff'],
    ['[ cut_off ]', 'cutOff'],
    ['(text cut off)', 'cutOff'],
    ['[more]', 'more'],
    ['[More]', 'more'],
    ['[more text]', 'more'],
    ['[More text below]', 'more'],
    ['(more)', 'more'],
  ] as const)('%s is recognised and removed', (marker, flag) => {
    const r = parseReadText(`Honey Oat ${marker}`);
    expect(r.text).toBe('Honey Oat');
    expect(r[flag]).toBe(true);
    expect(formatRead(reply({ text: `Honey Oat ${marker}` }))).not.toMatch(/[[\]()]/);
  });

  it('turns unreadable markers into a pause', () => {
    expect(parseReadText('Best before [unreadable] 2027').text).toBe('Best before ... 2027');
    expect(parseReadText('Best before [illegible] 2027').text).toBe('Best before ... 2027');
  });

  it('says several gaps in a row as one pause (v0.2 r02 had "... ... ... ...")', () => {
    expect(parseReadText('Grab a fork. ... ... ... ... 3 033').text).toBe('Grab a fork. ... 3 033');
    expect(parseReadText('Best before [unreadable] [illegible] 2027').text).toBe(
      'Best before ... 2027',
    );
    expect(parseReadText('Exp …… 27, Exp ... … 28').text).toBe('Exp ... 27, Exp ... 28');
    // Gaps with words between them are separate pauses.
    expect(parseReadText('Knor... Chatt... Add ... water').text).toBe(
      'Knor... Chatt... Add ... water',
    );
    expect(formatRead(reply({ text: 'Add ... ... ... water' }))).toBe(
      'On a cereal box, I think it says: Add ... water.',
    );
  });

  it('turns line breaks into pauses, without doubling punctuation (v0.3 Detailed used lines)', () => {
    expect(parseReadText('FULL MEAL Rs. 99\nSINCE 1838\nKnorr').text).toBe(
      'FULL MEAL Rs. 99. SINCE 1838. Knorr',
    );
    expect(parseReadText('Allergen Warning:\nContains Wheat,\nSoybean.\nKeep dry').text).toBe(
      'Allergen Warning: Contains Wheat, Soybean. Keep dry',
    );
    expect(parseReadText('Knorr \r\n\r\n  Chatt Patta\n').text).toBe('Knorr. Chatt Patta');
    expect(parseReadText('Net weight (500 g)\nEXP 27').text).toBe('Net weight (500 g). EXP 27');
  });

  it('line breaks next to markers: markers still found, no stray full stops', () => {
    expect(parseReadText('Kno... [cut off]\nChatt... [cut off]\nInstant Noodles')).toEqual({
      text: 'Kno... Chatt... Instant Noodles',
      cutOff: true,
      more: false,
    });
    expect(parseReadText('Best before 12 Mar [cut off]\nNet weight 500 g').text).toBe(
      'Best before 12 Mar. Net weight 500 g',
    );
    expect(parseReadText('Knorr\n[more]')).toEqual({ text: 'Knorr', cutOff: false, more: true });
    expect(parseReadText('Knorr\n[more]\nChatt Patta').text).toBe('Knorr. Chatt Patta');
    expect(parseReadText('...\n...\nwater').text).toBe('... water');
  });

  it('keeps the words of any other bracket group, and drops unpaired brackets', () => {
    expect(parseReadText('Price [sale] 2.99').text).toBe('Price sale 2.99');
    expect(parseReadText('Exit ] here [').text).toBe('Exit here');
  });

  it('keeps real parentheses from the label, even with marker-like words inside', () => {
    expect(parseReadText('Net weight (500 g)').text).toBe('Net weight (500 g)');
    expect(parseReadText('Orders (cut-off 2pm)').text).toBe('Orders (cut-off 2pm)');
    expect(parseReadText('Orders (cut-off 2pm)').cutOff).toBe(false);
  });

  it('no markers: text unchanged, no flags', () => {
    expect(parseReadText('Honey Oat Crunch.')).toEqual({
      text: 'Honey Oat Crunch.',
      cutOff: false,
      more: false,
    });
  });
});

describe('formatRead: short is never more than 40 words (v0.2 gave 139)', () => {
  const sentence = (n: number) => `${'word '.repeat(n - 1)}end.`;
  const words = (s: string) => s.split(' ').length;

  it('cuts after the last full sentence that fits, then says there is more', () => {
    const text = [sentence(15), sentence(15), sentence(15), sentence(15)].join(' ');
    expect(capWords(text)).toEqual({ text: [sentence(15), sentence(15)].join(' '), cut: true });
    const spoken = formatRead(reply({ summary: '', text }), 'short');
    expect(spoken).toBe(`${[sentence(15), sentence(15)].join(' ')} ${READ_MORE}`);
  });

  it('with no sentence end that fits, cuts at the limit and ends with "..."', () => {
    const r = capWords(Array(60).fill('word').join(' '));
    expect(r.cut).toBe(true);
    expect(r.text.endsWith('word...')).toBe(true);
    expect(words(r.text)).toBe(SHORT_MAX_WORDS);
  });

  it('does not take "Rs." near the start for a sentence end', () => {
    const text = `FULL MEAL Rs. 99 ${Array(50).fill('word').join(' ')}`;
    expect(words(capWords(text).text)).toBe(SHORT_MAX_WORDS);
  });

  it('says "There is more text." only once when the AI also wrote [more]', () => {
    const spoken = formatRead(reply({ summary: '', text: `${sentence(45)} [more]` }), 'short');
    expect(spoken.split(READ_MORE)).toHaveLength(2);
  });

  it('the added "..." of a cut does not make the reply sound unsure', () => {
    const spoken = formatRead(reply({ text: Array(60).fill('word').join(' ') }), 'short');
    expect(spoken.startsWith('On a cereal box: word')).toBe(true);
  });

  it('a reply in lines is spoken line by line, and short cuts after the last line that fits', () => {
    expect(
      formatRead(reply({ summary: 'a laptop screen', text: '2. Progress\nIf the room is empty' })),
    ).toBe('On a laptop screen: 2. Progress. If the room is empty.');
    const line = 'one two three four five six seven eight nine ten';
    const spoken = formatRead(reply({ text: Array(5).fill(line).join('\n') }), 'short');
    expect(spoken).toBe(`On a cereal box: ${Array(4).fill(line).join('. ')}. ${READ_MORE}`);
  });

  it('detailed is never cut, and short text under the limit is unchanged', () => {
    const long = Array(60).fill('word').join(' ');
    expect(formatRead(reply({ summary: '', text: long }), 'detailed')).toBe(`${long}.`);
    expect(formatRead(reply(), 'short')).toBe(formatRead(reply(), 'detailed'));
  });
});

describe('formatRead: a gap in the text means unsure, whatever the AI claims', () => {
  it('"..." for an unreadable word', () => {
    const spoken = formatRead(reply({ confidence: 'high', text: 'Best before ... 2027' }));
    expect(spoken).toBe('On a cereal box, I think it says: Best before ... 2027.');
  });

  it('[cut off] at the photo edge', () => {
    const spoken = formatRead(reply({ confidence: 'high', text: 'Knor [cut off]' }));
    expect(spoken).toBe(`On a cereal box, I think it says: Knor. ${READ_CUT_OFF}`);
  });
});
