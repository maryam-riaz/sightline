import { describe, expect, it } from 'vitest';
import { mockDescribeResponse } from '../../shared/mock';
import { ImageIssueSchema } from '../../shared/schemas';
import {
  describeObject,
  formatError,
  formatImageIssue,
  formatResponse,
  isImageAdvice,
} from './format';

describe('formatResponse', () => {
  it('short describe: summary + up to 3 objects with clock directions', () => {
    const text = formatResponse(mockDescribeResponse('r1', 'describe', 'short'), 'short');
    expect(text).toBe(
      "A desk in a small room. A laptop, ahead, close. A water bottle, at 2 o'clock, close. Maybe a door, at 3 o'clock, far.",
    );
  });

  it('detailed describe includes more objects', () => {
    const text = formatResponse(mockDescribeResponse('r1', 'describe', 'detailed'), 'detailed');
    expect(text).toContain('window');
  });

  it('read mode speaks the text', () => {
    const text = formatResponse(mockDescribeResponse('r1', 'read', 'short'), 'short');
    expect(text).toMatch(/^Honey Oat Crunch/);
  });

  it('low confidence says "I think"', () => {
    const res = {
      ...mockDescribeResponse('r1', 'describe', 'short'),
      confidence: 'low' as const,
      objects: [],
    };
    expect(formatResponse(res, 'short')).toBe('I think this is a desk in a small room.');
  });

  it('image issues give actionable advice', () => {
    const res = {
      ...mockDescribeResponse('r1', 'describe', 'short'),
      imageIssue: 'too_dark' as const,
    };
    expect(formatResponse(res, 'short')).toMatch(/too dark/);
  });

  it('uses "an" before vowels', () => {
    expect(
      describeObject({ name: 'umbrella', direction: 9, distance: 'medium', confidence: 'high' }),
    ).toBe("an umbrella, at 9 o'clock");
  });

  it('has a message for every error code', () => {
    expect(formatError('TIMEOUT')).toMatch(/longer than usual/);
    expect(formatError('NETWORK')).toMatch(/internet/);
  });

  it('read mode gives the same image-issue advice whether it came from the phone check or the AI', () => {
    const res = {
      ...mockDescribeResponse('r1', 'read', 'short'),
      imageIssue: 'blurry' as const,
    };
    expect(formatResponse(res, 'short')).toBe(formatImageIssue('blurry'));
  });
  
});

describe('isImageAdvice (error cue instead of success)', () => {
  const describeRes = mockDescribeResponse('r1', 'describe', 'short');
  const readRes = mockDescribeResponse('r1', 'read', 'short');

  it('knows the advice for every image issue in the contract', () => {
    for (const issue of ImageIssueSchema.unwrap().options) {
      expect(isImageAdvice(formatImageIssue(issue))).toBe(true);
    }
  });

  it('describe: only advice when nothing could be described', () => {
    const nothing = formatResponse({ ...describeRes, imageIssue: 'nothing_visible' }, 'short');
    const dark = formatResponse({ ...describeRes, imageIssue: 'too_dark', objects: [] }, 'short');
    expect(isImageAdvice(nothing)).toBe(true);
    expect(isImageAdvice(dark)).toBe(true);
  });

  it('describe: a description, even with a caution, is an answer', () => {
    expect(isImageAdvice(formatResponse(describeRes, 'short'))).toBe(false);
    const cautioned = formatResponse({ ...describeRes, imageIssue: 'blurry' }, 'short');
    expect(cautioned).toContain(describeRes.summary);
    expect(isImageAdvice(cautioned)).toBe(false);
  });

  it('read: no text or a bad photo is advice; text read aloud is an answer', () => {
    const noText = { ...readRes, text: null, imageIssue: 'no_text_found' as const };
    expect(isImageAdvice(formatResponse(noText, 'short'))).toBe(true);
    expect(isImageAdvice(formatResponse({ ...readRes, text: null }, 'short'))).toBe(true);
    expect(isImageAdvice(formatResponse({ ...readRes, imageIssue: 'blurry' }, 'short'))).toBe(true);
    expect(isImageAdvice(formatResponse(readRes, 'short'))).toBe(false);
  });

  it('text that only contains advice is not advice', () => {
    expect(isImageAdvice(`Exit. ${formatImageIssue('too_dark')}`)).toBe(false);
  });
});
