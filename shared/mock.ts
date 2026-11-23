/**
 * Canned responses used when VITE_USE_MOCK_API=true (frontend) or MOCK_AI=true (server).
 * Lets Members 1 and 3 build and test without Gemini. Members 1 & 2: add more realistic cases.
 */
import type { DescribeResponse, Detail, Mode } from './schemas.js';

export function mockDescribeResponse(
  requestId: string,
  mode: Mode,
  detail: Detail,
): DescribeResponse {
  if (mode === 'read') {
    return {
      requestId,
      mode,
      summary: 'A cereal box.',
      objects: [],
      text: 'Honey Oat Crunch. Net weight 500 grams. Best before March 2027.',
      confidence: 'high',
      imageIssue: null,
      timing: { modelMs: 0, totalMs: 0 },
      mock: true,
    };
  }
  const objects: DescribeResponse['objects'] = [
    { name: 'laptop', direction: 12, distance: 'near', confidence: 'high' },
    { name: 'water bottle', direction: 2, distance: 'near', confidence: 'high' },
    { name: 'door', direction: 3, distance: 'far', confidence: 'low' },
    { name: 'chair', direction: 10, distance: 'medium', confidence: 'high' },
    { name: 'window', direction: 9, distance: 'far', confidence: 'high' },
  ];
  return {
    requestId,
    mode,
    summary: 'A desk in a small room.',
    objects: detail === 'short' ? objects.slice(0, 3) : objects,
    text: null,
    confidence: 'high',
    imageIssue: null,
    timing: { modelMs: 0, totalMs: 0 },
    mock: true,
  };
}
