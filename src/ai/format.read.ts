/**
 * Read-mode wording and the spoken error messages. Owner: Member 2.
 * Tests: format.read.test.ts (Read), format.test.ts (errors). Decisions: DECISIONS.md → Read mode.
 *
 * What the user hears in Read mode:
 *  - What the text is on first, from the AI's summary: "On a cereal box: Honey Oat Crunch."
 *  - "I think it says: ..." when the AI is unsure, the photo had a problem, or the text itself shows a
 *    gap ("..." or [cut off]) even though the AI said it was sure.
 *  - "Part of the text is cut off. ..." when the AI marked [cut off] (prompts.read.ts).
 *  - Short: at most SHORT_MAX_WORDS words whatever the AI returns (cut at the last full sentence that
 *    fits), then "There is more text." That is also said when the AI left text out ([more]).
 *  - Dark or blurry photo with some text: that text (hedged), then the caution, as in Describe mode.
 *  - No text could be read: only the advice for the photo's problem, else "I don't see any text...".
 * The prompt's markers are removed in any spelling ([Cut-off], (more text), ...), so brackets are never
 * spoken. Each line break in the text becomes a pause (a full stop), so lines are not run together.
 * Long text is split into pieces for speech by speech.ts.
 *
 * TODO (Member 2):
 *  [ ] tune wording with real users at the pilot (Day 5)
 */
import type { DescribeResponse, Detail, ErrorCode } from '../../shared/schemas';
import { formatImageCaution, formatImageIssue, lowerFirst } from './format.common';

export const READ_CUT_OFF = 'Part of the text is cut off. Try moving the phone back.';
export const READ_MORE = 'There is more text.';
/** Short mode's word limit (DECISIONS.md → Read mode). The prompt asks for it too; this enforces it. */
export const SHORT_MAX_WORDS = 40;
/** A summary longer than this is a description, not "what the text is on": it is not said. */
const MAX_SURFACE_WORDS = 8;

export interface ReadText {
  /** The text to speak, without markers. */
  text: string;
  /** The AI marked text running off the photo edge. */
  cutOff: boolean;
  /** The AI left text out (short mode). */
  more: boolean;
}

/**
 * Removes the prompt's markers and says which appeared. Tolerant of how the model spells them:
 *  - [cut off], [Cut off], [cut-off], [CUTOFF], (text cut off) ...  → cutOff
 *  - [more], [More], [more text], (more) ...                         → more
 *  - [unreadable], [illegible], [...] ...                            → "..." (a pause)
 *  - any other [square bracket] group keeps its words without the brackets; real (parentheses) stay.
 * Unpaired brackets are dropped, so a bracket is never spoken. Several gaps in a row ("... ... ...")
 * become one "...", so a run of unreadable text is one pause. Line breaks become pauses too.
 */
export function parseReadText(raw: string): ReadText {
  let cutOff = false;
  let more = false;
  const unmarked = raw.replace(
    /([[(])([^[\]()]{0,40})([\])])/g,
    (group, open: string, inner: string) => {
      const word = inner
        .toLowerCase()
        .replace(/[\s_-]+/g, ' ')
        .trim();
      // The whole group must be the marker: a real "(cut-off 2pm)" on a label is kept.
      if (/^(text (is )?)?cut ?off( here| text)?\.?$/.test(word)) {
        cutOff = true;
        return ' ';
      }
      if (/^(there is |and )?more( text)?( below| left)?\.?$/.test(word)) {
        more = true;
        return ' ';
      }
      if (/^(unreadable|illegible|unclear|\.\.\.|…)/.test(word)) return ' ... ';
      return open === '[' ? ` ${inner} ` : group;
    },
  );
  const text = lineBreaksToPauses(unmarked)
    .replace(/[[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    // "... ... ..." or "… …" → "...": one pause, however many gaps the AI wrote in a row.
    .replace(/(?:\.{3}|…)(?: ?(?:\.{3}|…))+/g, '...')
    // "500 g ." → "500 g." where a marker was removed (not before "...", a pause).
    .replace(/\s+([,;:!?]|\.(?!\.))/g, '$1')
    .trim();
  return { text, cutOff, more };
}

/**
 * The AI often puts each printed line on its own line ("FULL MEAL Rs. 99\nSINCE 1838\nKnorr"). Joined
 * with spaces, the lines would be spoken as one run-on sentence, so a line break becomes a full stop: a
 * pause. No full stop is added where the line already ends with punctuation ("Warning:", "...").
 */
function lineBreaksToPauses(s: string): string {
  return s.replace(/[ \t]*(?:\r?\n[ \t]*)+/g, (lineBreak: string, at: number) => {
    const before = s.slice(0, at);
    const after = s.slice(at + lineBreak.length);
    const ended = /[.!?:;,…]["'’)\]]?$/.test(before);
    return ended || !/\S/.test(before) || !/\S/.test(after) ? ' ' : '. ';
  });
}

/** "A cereal box." → "a cereal box"; "egg box" → "an egg box"; '' or a long description → ''. */
function textSurface(summary: string): string {
  const s = summary.trim().replace(/[.!?:;,]+$/, '');
  if (!s || s.split(/\s+/).length > MAX_SURFACE_WORDS) return '';
  if (/^(a|an|the)\s/i.test(s)) return lowerFirst(s);
  return `${/^[aeiou]/i.test(s) ? 'an' : 'a'} ${s}`;
}

/** Ends with a full stop if it has no end punctuation, so a following sentence reads as separate. */
const endSentence = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);

/**
 * At most `max` words. Cuts after the last full sentence that fits, if that keeps at least half of them
 * (so "Rs. 99" is not mistaken for a sentence end near the start); else after `max` words, ending "...".
 * `text` has single spaces (parseReadText).
 */
export function capWords(text: string, max = SHORT_MAX_WORDS): { text: string; cut: boolean } {
  const words = text.split(' ');
  if (words.length <= max) return { text, cut: false };
  const head = words.slice(0, max);
  for (let n = max; n >= Math.ceil(max / 2); n--) {
    if (/[.!?]["')\]]?$/.test(head[n - 1])) return { text: head.slice(0, n).join(' '), cut: true };
  }
  return { text: `${head.join(' ').replace(/[,;:]$/, '')}...`, cut: true };
}

export function formatRead(res: DescribeResponse, detail: Detail = 'detailed'): string {
  const parsed = parseReadText(res.text ?? '');
  const { cutOff } = parsed;
  const issue = res.imageIssue;
  // No text that could be read: only the advice (the photo's own problem if it had one).
  if (!/[\p{L}\p{N}]/u.test(parsed.text) || issue === 'no_text_found') {
    return formatImageIssue(issue && issue !== 'no_text_found' ? issue : 'no_text_found');
  }
  // Unsure: the AI said so, the photo had a problem but some text was still read, or the text shows a
  // gap the AI marked ("..." for unreadable, [cut off]) while still claiming to be sure.
  const unsure =
    res.confidence === 'low' || issue !== null || cutOff || /\.\.\.|…/.test(parsed.text);
  // Short: never more than SHORT_MAX_WORDS words, whatever the AI returned.
  const capped = detail === 'short' ? capWords(parsed.text) : { text: parsed.text, cut: false };
  const text = capped.text;
  const more = parsed.more || capped.cut;
  const on = textSurface(res.summary);
  const lead = on
    ? unsure
      ? `On ${on}, I think it says: `
      : `On ${on}: `
    : unsure
      ? 'I think it says: '
      : '';
  const parts = [endSentence(lead + text)];
  if (cutOff) parts.push(READ_CUT_OFF);
  if (more) parts.push(READ_MORE);
  if (issue === 'too_dark' || issue === 'blurry') parts.push(formatImageCaution(issue));
  return parts.join(' ');
}

/** What the app says when something goes wrong. */
export function formatError(code: ErrorCode): string {
  switch (code) {
    case 'TIMEOUT':
      return 'This is taking longer than usual. Please try again.';
    case 'NETWORK':
      return 'No internet connection. Please check your connection.';
    case 'RATE_LIMITED':
      return 'The service is busy. Please try again in a minute.';
    case 'IMAGE_TOO_LARGE':
    case 'BAD_REQUEST':
      return 'Something went wrong with the picture. Please try again.';
    default:
      return 'Sorry, something went wrong. Please try again.';
  }
}
