/**
 * Read-mode wording, "I think…" for low confidence, and spoken error messages. Owner: Member 2.
 * Tests: format.test.ts.
 *
 * TODO (Member 2):
 *  [ ] long text: split into sentences / chunks for speech
 *  [ ] tune wording with real users at the pilot (Day 5)
 *  [ ] a clear spoken message for every ErrorCode
 */
import type { DescribeResponse, ErrorCode } from '../../shared/schemas';
import { formatImageIssue } from './format.common';

export function formatRead(res: DescribeResponse): string {
  if (!res.text || res.imageIssue === 'no_text_found') return formatImageIssue('no_text_found');
  return res.confidence === 'low' ? `I think it says: ${res.text}` : res.text;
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
