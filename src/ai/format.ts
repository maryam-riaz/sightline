/**
 * Turns the structured API response into the sentence the app speaks.
 * Doing this in code (not in the prompt) keeps wording consistent and testable.
 * Owners: Member 1 (describe wording) · Member 2 (read wording, "I think…", error messages).
 * Tests: format.test.ts.
 *
 * TODO (Member 1 for describe, Member 2 for read):
 *  [ ] tune wording with real users at the pilot (Day 5)
 *  [ ] keep "short" to roughly one breath (~20 words)
 */
import type {
  DescribeResponse,
  Detail,
  ErrorCode,
  ImageIssue,
  SceneObject,
} from '../../shared/schemas';

const DISTANCE_WORDS: Record<SceneObject['distance'], string> = {
  near: 'close',
  medium: '',
  far: 'far',
  unknown: '',
};

export function describeObject(o: SceneObject): string {
  const where = o.direction === 12 ? 'ahead' : `at ${o.direction} o'clock`;
  const dist = DISTANCE_WORDS[o.distance];
  const name = o.confidence === 'low' ? `maybe a ${o.name}` : `${article(o.name)} ${o.name}`;
  return [name, where, dist].filter(Boolean).join(', ');
}

function article(word: string): string {
  return /^[aeiou]/i.test(word) ? 'an' : 'a';
}

export function formatResponse(res: DescribeResponse, detail: Detail): string {
  if (res.imageIssue && res.imageIssue !== 'no_text_found') return formatImageIssue(res.imageIssue);

  if (res.mode === 'read') {
    if (!res.text || res.imageIssue === 'no_text_found') return formatImageIssue('no_text_found');
    return res.confidence === 'low' ? `I think it says: ${res.text}` : res.text;
  }

  const prefix = res.confidence === 'low' ? 'I think this is ' : '';
  const summary = prefix ? prefix + lowerFirst(res.summary) : res.summary;
  const limit = detail === 'short' ? 3 : 6;
  const objects = res.objects.slice(0, limit).map(describeObject);
  if (objects.length === 0) return summary;
  return `${summary} ${objects.map(capitalize).join('. ')}.`;
}

/** Actionable advice for a bad photo (used by the on-device check AND the AI response). */
export function formatImageIssue(issue: NonNullable<ImageIssue>): string {
  switch (issue) {
    case 'too_dark':
      return "It's too dark to see. Try turning on a light.";
    case 'blurry':
      return 'The picture may be blurry. Hold the phone still and try again.';
    case 'nothing_visible':
      return "I can't see anything clearly. Try moving the phone.";
    case 'no_text_found':
      return "I don't see any text. Try moving closer.";
  }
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

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
