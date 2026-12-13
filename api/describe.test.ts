import { describe, expect, it, vi } from 'vitest';
import handler from './describe';
import { DescribeResponseSchema, ErrorResponseSchema } from '../shared/schemas';

// A fake Gemini, used only by tests that set GEMINI_API_KEY (the others take the mock path).
const callGemini = vi.hoisted(() => vi.fn());
vi.mock('./_lib/gemini.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./_lib/gemini.js')>()),
  callGemini,
}));

function call(body: unknown, method = 'POST') {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    status(c: number) {
      this.statusCode = c;
      return this;
    },
    json(b: unknown) {
      this.body = b;
      return this;
    },
    setHeader(name: string, value: string) {
      this.headers[name.toLowerCase()] = value;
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

  it('sends the prompt version in the x-prompt-version header', async () => {
    delete process.env.GEMINI_API_KEY;
    const res = await call({ image: 'abc', mode: 'describe', detail: 'short', requestId: 'r3' });
    expect(res.headers['x-prompt-version']).toMatch(/^describe-v\d+\.\d+\+read-v\d+\.\d+$/);
  });

  it('rejects an invalid body with BAD_REQUEST', async () => {
    const res = await call({ mode: 'describe' });
    expect(res.statusCode).toBe(400);
    expect(ErrorResponseSchema.parse(res.body).error.code).toBe('BAD_REQUEST');
  });

  // Member 2, read-v0.3: the model sometimes returns objects in Read mode (9 of 24 v0.2 harness replies).
  it('read mode never returns objects, even if the model sends some; describe keeps them', async () => {
    const object = { name: 'noodle packet', direction: 12, distance: 'near', confidence: 'high' };
    callGemini.mockResolvedValue({
      output: {
        summary: 'a noodle packet',
        objects: [object],
        text: 'Knor [cut off]',
        confidence: 'low',
        imageIssue: null,
      },
      modelMs: 5,
    });
    process.env.GEMINI_API_KEY = 'test-key';
    try {
      const read = await call({ image: 'abc', mode: 'read', detail: 'short', requestId: 'r4' });
      expect(read.statusCode).toBe(200);
      const body = DescribeResponseSchema.parse(read.body);
      expect(body.objects).toEqual([]);
      expect(body.text).toBe('Knor [cut off]');
      const desc = await call({ image: 'abc', mode: 'describe', detail: 'short', requestId: 'r5' });
      expect(DescribeResponseSchema.parse(desc.body).objects).toEqual([object]);
    } finally {
      delete process.env.GEMINI_API_KEY;
    }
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
