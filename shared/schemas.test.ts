import { describe, expect, it } from 'vitest';
import { mockDescribeResponse } from './mock';
import { DescribeRequestSchema, DescribeResponseSchema } from './schemas';

describe('contract', () => {
  it('mock responses satisfy the response schema (both modes, both detail levels)', () => {
    for (const mode of ['describe', 'read'] as const)
      for (const detail of ['short', 'detailed'] as const)
        expect(
          DescribeResponseSchema.safeParse(mockDescribeResponse('r', mode, detail)).success,
        ).toBe(true);
  });

  it('rejects requests with an unknown mode', () => {
    expect(
      DescribeRequestSchema.safeParse({ image: 'x', mode: 'sing', detail: 'short', requestId: 'r' })
        .success,
    ).toBe(false);
  });

  it('rejects clock directions outside 1–12', () => {
    const bad = { ...mockDescribeResponse('r', 'describe', 'short') };
    bad.objects = [{ name: 'x', direction: 13, distance: 'near', confidence: 'high' }];
    expect(DescribeResponseSchema.safeParse(bad).success).toBe(false);
  });
});
