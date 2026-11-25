/**
 * Wording shared by both modes and by the on-device image check.
 * Changing this affects Describe (M1) AND Read (M2), so a PR touching it needs both to review.
 */
import type { ImageIssue } from '../../shared/schemas';

/** Actionable advice for a bad photo (used by the on-device check AND the AI response). */
export function formatImageIssue(issue: NonNullable<ImageIssue>): string {
  switch (issue) {
    case 'too_dark':
      return "It's too dark to see. Try turning on a light.";
    case 'blurry':
      return 'The picture is blurry. Hold the phone still and try again.';
    case 'nothing_visible':
      return "I can't see anything clearly. Try moving the phone.";
    case 'no_text_found':
      return "I don't see any text. Try moving closer.";
  }
}

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
