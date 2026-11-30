import { describe, expect, it } from 'vitest';
import type { DescribeResponse } from '../../shared/schemas';
import { formatImageCaution, formatImageIssue } from './format.common';
import { formatResponse } from './format';

function response(overrides: Partial<DescribeResponse> = {}): DescribeResponse {
  return {
    requestId: 'r1',
    mode: 'describe',
    summary: 'Cluttered desk with a laptop.',
    objects: [
      { name: 'laptop', direction: 12, distance: 'near', confidence: 'high' },
      { name: 'lamp', direction: 2, distance: 'near', confidence: 'high' },
    ],
    text: null,
    confidence: 'high',
    imageIssue: null,
    timing: { modelMs: 1000, totalMs: 1100 },
    mock: false,
    ...overrides,
  };
}

const PLAIN = "Cluttered desk with a laptop. A laptop, ahead, close. A lamp, at 2 o'clock, close.";

describe('describe wording with image issues', () => {
  it('no issue: just the description', () => {
    expect(formatResponse(response(), 'short')).toBe(PLAIN);
  });

  it('too dark but described: the description first, then a short caution', () => {
    const text = formatResponse(response({ imageIssue: 'too_dark' }), 'short');
    expect(text).toBe(`${PLAIN} ${formatImageCaution('too_dark')}`);
    expect(text).toMatch(/too dark/);
  });

  it('blurry but described: the description, then the caution', () => {
    const text = formatResponse(response({ imageIssue: 'blurry' }), 'short');
    expect(text.startsWith(PLAIN)).toBe(true);
    expect(text).toMatch(/may be blurry/);
  });

  it('dark or blurry with nothing to describe: only the advice', () => {
    expect(formatResponse(response({ imageIssue: 'too_dark', objects: [] }), 'short')).toBe(formatImageIssue('too_dark'));
    expect(formatResponse(response({ imageIssue: 'blurry', objects: [] }), 'short')).toBe(formatImageIssue('blurry'));
  });

  it('nothing_visible: only the advice, even if the model listed objects', () => {
    expect(formatResponse(response({ imageIssue: 'nothing_visible' }), 'short')).toBe(formatImageIssue('nothing_visible'));
  });

  it('keeps the "I think" prefix before the caution', () => {
    const text = formatResponse(response({ confidence: 'low', imageIssue: 'too_dark' }), 'short');
    expect(text.startsWith('I think this is cluttered desk with a laptop.')).toBe(true);
    expect(text.endsWith(formatImageCaution('too_dark'))).toBe(true);
  });

  it('the advice says the picture MAY be blurry (the phone check cannot be sure)', () => {
    expect(formatImageIssue('blurry')).toBe('The picture may be blurry. Hold the phone still and try again.');
  });
});

describe('read mode is unchanged', () => {
  it('speaks only the advice when the photo has a problem', () => {
    const res = response({ mode: 'read', objects: [], text: 'Honey Oat', imageIssue: 'blurry' });
    expect(formatResponse(res, 'short')).toBe(formatImageIssue('blurry'));
  });
});