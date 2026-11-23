import { describe, expect, it, vi } from 'vitest';
import handler from './describe';
import { DescribeResponseSchema, ErrorResponseSchema } from '../shared/schemas';

function call(body: unknown, method = 'POST') {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    status(c: number) {
      this.statusCode = c;
      return this;
    },
    json(b: unknown) {
      this.body = b;
      return this;
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return handler({ method, body, headers: {} } as any, res as any).then(() => res);
}

describe('POST /api/describe', () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});

  it('returns a valid mock response when no API key is set', async () => {
    delete process.env.GEMINI_API_KEY;
    const res = await call({ image: 'abc', mode: 'describe', detail: 'short', requestId: 'r1' });
    expect(res.statusCode).toBe(200);
    expect(DescribeResponseSchema.parse(res.body).mock).toBe(true);
  });

  it('rejects an invalid body with BAD_REQUEST', async () => {
    const res = await call({ mode: 'describe' });
    expect(res.statusCode).toBe(400);
    expect(ErrorResponseSchema.parse(res.body).error.code).toBe('BAD_REQUEST');
  });

  it('rejects oversized images', async () => {
    const res = await call({
      image: 'a'.repeat(2_000_001),
      mode: 'read',
      detail: 'short',
      requestId: 'r2',
    });
    expect(res.statusCode).toBe(413);
  });
});
