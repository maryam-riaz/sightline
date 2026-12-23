import type { VercelRequest, VercelResponse } from '@vercel/node';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../shared/config';
import { mockFindResponse } from '../shared/inspectionMock';
import {
  inspectClothing,
  inspectProduct,
  inspectBanknote,
  inspectImage,
  inspectPrice,
} from '../src/ai/inspectClient';
import handler from './inspect';

const generateContent = vi.hoisted(() => vi.fn());
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));
vi.mock('./_lib/log', () => ({ slog: vi.fn() }));
vi.mock('../src/lib/logger', () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const request = {
  task: 'findTarget',
  requestId: 'r1',
  target: ' keys ',
  image: '/9j/2Q==',
} as const;

async function call(body: unknown, method = 'POST') {
  let status = 0;
  let payload: unknown;
  const response = {
    status(code: number) {
      status = code;
      return this;
    },
    json(data: unknown) {
      payload = data;
    },
  };
  await handler({ body, method } as VercelRequest, response as unknown as VercelResponse);
  return Response.json(payload, { status });
}

beforeEach(() => {
  generateContent.mockReset();
  vi.stubEnv('GEMINI_API_KEY', 'test');
  vi.stubEnv('GEMINI_MODEL', 'test-model');
  vi.stubEnv('MOCK_AI', 'false');
  vi.stubEnv('VITE_USE_MOCK_API', 'false');
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw new Error('Unexpected network request');
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Find inspection', () => {
  it.each(['visible', 'unclear', 'absent'] as const)(
    'passes %s through the client and handler',
    async (scenario) => {
      const { outcome, position, confidence, framing } = mockFindResponse('r1', scenario);
      const fields = { outcome, position, confidence, framing };
      generateContent.mockResolvedValue({ text: JSON.stringify(fields) });
      const send = vi.fn((_url: string, init: RequestInit) =>
        call(JSON.parse(String(init.body)), init.method),
      );
      vi.stubGlobal('fetch', send);
      await expect(inspectImage(request)).resolves.toMatchObject({
        ...fields,
        requestId: 'r1',
        mock: false,
      });
      expect(send).toHaveBeenCalledWith(
        '/api/inspect',
        expect.objectContaining({ method: 'POST' }),
      );
      const gemini = generateContent.mock.calls[0][0];
      expect(gemini.contents[0].parts[0].inlineData.data).toBe(request.image);
      expect(gemini.contents[0].parts[1].text).toContain('"keys"');
      expect(gemini.config.responseJsonSchema.properties).toHaveProperty('outcome');
      expect(gemini.config.responseJsonSchema).not.toHaveProperty('$schema');
    },
  );

  it('rejects invalid requests and oversized uploads before calling the model', async () => {
    expect((await call(request, 'GET')).status).toBe(400);
    expect((await call({ ...request, target: ' ' })).status).toBe(400);
    expect(
      (await call({ ...request, image: 'a'.repeat(CONFIG.MAX_IMAGE_BASE64_CHARS + 1) })).status,
    ).toBe(413);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it('requires an explicit mock flag for canned directions', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    expect((await call(request)).status).toBe(500);
    vi.stubEnv('MOCK_AI', 'true');
    expect(await (await call(request)).json()).toEqual({
      ...mockFindResponse('r1', 'visible'),
      timing: { modelMs: 0, totalMs: expect.any(Number) },
    });
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
    await expect(inspectImage(request)).resolves.toEqual(mockFindResponse('r1', 'visible'));
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects a guessed position and maps Gemini quota errors', async () => {
    generateContent
      .mockResolvedValueOnce({
        text: JSON.stringify({
          outcome: 'unclear',
          confidence: 'low',
          position: 'right',
          framing: null,
        }),
      })
      .mockRejectedValueOnce({ status: 429 });
    expect((await call(request)).status).toBe(502);
    expect((await call(request)).status).toBe(429);
  });

  it('rejects another request’s result without retrying', async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json(mockFindResponse('other', 'visible')));
    await expect(inspectImage(request)).rejects.toMatchObject({ code: 'MODEL_ERROR' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each(['headers', 'body'])(
    'shares one six-second deadline through retry and delayed %s',
    async (phase) => {
      vi.useFakeTimers();
      vi.mocked(fetch)
        .mockResolvedValueOnce(new Response('', { status: 503 }))
        .mockImplementationOnce((_, init) => {
          const signal = init!.signal!;
          if (phase === 'headers') {
            return new Promise<Response>((_, reject) =>
              signal.addEventListener('abort', () => reject(signal.reason)),
            );
          }
          return Promise.resolve(
            new Response(
              new ReadableStream({
                start(controller) {
                  signal.addEventListener('abort', () => controller.error(signal.reason));
                },
              }),
            ),
          );
        });
      const result = expect(inspectImage(request)).rejects.toMatchObject({ code: 'TIMEOUT' });
      await vi.advanceTimersByTimeAsync(5999);
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(vi.mocked(fetch).mock.calls[1][1]?.signal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await result;
      expect(vi.getTimerCount()).toBe(0);
    },
  );
});

describe('Shopping price inspection', () => {
  const price = {
    requestId: 'price-1',
    task: 'readPrice',
    source: 'tag',
    image: request.image,
  } as const;

  it.each(['tag', 'receipt'] as const)(
    'reads a %s through the client and server',
    async (source) => {
      generateContent.mockResolvedValue({
        text: JSON.stringify({ outcome: 'readable', printed: '1,250.00', confidence: 'high' }),
      });
      vi.mocked(fetch).mockImplementation((_, init) => call(JSON.parse(String(init?.body))));
      const reply = await inspectPrice({ ...price, source });
      expect(reply).toMatchObject({ source, printed: '1,250.00', mock: false });
      const prompt = generateContent.mock.calls[0][0].contents[0].parts[1].text;
      expect(prompt).toContain(source === 'tag' ? 'selling price' : 'final purchase total');
    },
  );

  it.each(['370.50', '3,70', '-50', '0', '9007199254740992', '100 or 200'])(
    'rejects invalid printed amount %s',
    async (printed) => {
      generateContent.mockResolvedValue({
        text: JSON.stringify({ outcome: 'readable', confidence: 'high', printed }),
      });
      expect((await call(price)).status).toBe(502);
    },
  );

  it.each(['multiple', 'unclear', 'unsupported', 'missing'])(
    'keeps %s scans out of confirmation',
    async (outcome) => {
      generateContent.mockResolvedValue({
        text: JSON.stringify({ outcome, confidence: 'low', printed: null }),
      });
      expect(await (await call(price)).json()).toMatchObject({ outcome, printed: null });
    },
  );

  it('rejects wrong source and low confidence candidates', async () => {
    vi.stubEnv('MOCK_AI', 'true');
    const fixture = await (await call(price)).json();
    vi.mocked(fetch)
      .mockResolvedValueOnce(Response.json({ ...fixture, source: 'receipt' }))
      .mockResolvedValueOnce(Response.json({ ...fixture, confidence: 'low' }));
    await expect(inspectPrice(price)).rejects.toMatchObject({ code: 'MODEL_ERROR' });
    await expect(inspectPrice(price)).rejects.toMatchObject({ code: 'MODEL_ERROR' });
  });
});

describe('Pakistani banknotes', () => {
  const note = { task: 'identifyBanknote', requestId: 'note-1', image: request.image } as const;
  it.each(['10', '20', '50', '75', '100', '500', '1000', '5000'])(
    'passes a single clear Rs %s note through both validators',
    async (denomination) => {
      generateContent.mockResolvedValue({
        text: JSON.stringify({ outcome: 'readable', confidence: 'high', denomination }),
      });
      vi.mocked(fetch).mockImplementation((_, init) => call(JSON.parse(String(init?.body))));
      await expect(inspectBanknote(note)).resolves.toMatchObject({
        task: note.task,
        requestId: note.requestId,
        mock: false,
        denomination,
      });
      expect(generateContent.mock.calls[0][0].contents[0].parts[1].text).toContain(
        'Pakistani banknote',
      );
    },
  );

  it.each(['unclear', 'multiple', 'missing', 'unsupported'])(
    'returns no amount for %s',
    async (outcome) => {
      generateContent.mockResolvedValue({
        text: JSON.stringify({ outcome, confidence: 'low', denomination: null }),
      });
      expect(await (await call(note)).json()).toMatchObject({ outcome, denomination: null });
    },
  );

  it.each([
    { denomination: '200' },
    { denomination: '50', confidence: 'low' },
    { denomination: '100', outcome: 'multiple' },
    { denomination: null },
    { denomination: '10', serial: 'unexpected' },
  ])('rejects inconsistent or unsafe output %o', async (invalid) => {
    const result = { outcome: 'readable', confidence: 'high', ...invalid };
    generateContent.mockResolvedValue({ text: JSON.stringify(result) });
    expect((await call(note)).status).toBe(502);
    vi.mocked(fetch).mockResolvedValue(
      Response.json({
        requestId: note.requestId,
        task: note.task,
        ...result,
        mock: false,
        timing: { modelMs: 0, totalMs: 0 },
      }),
    );
    await expect(inspectBanknote(note)).rejects.toMatchObject({ code: 'MODEL_ERROR' });
  });

  it('labels demo results and keeps mock scans local', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
    await expect(inspectBanknote(note)).resolves.toMatchObject({ mock: true, denomination: '500' });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('Compare inspection', () => {
  const req = {
    task: 'readProductFields',
    slot: 'A',
    requestId: 'r1',
    image: request.image,
  } as const;
  const product = { name: 'Milk', size: '1 L', price: null, expiry: null, ingredients: null };
  it('reads one label through the client and server', async () => {
    generateContent.mockResolvedValue({ text: JSON.stringify({ product, confidence: 'high' }) });
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) => call(JSON.parse(String(init.body)))),
    );
    await expect(inspectProduct(req)).resolves.toMatchObject({ product, slot: 'A', mock: false });
  });
  it('rejects an unexpected slot before calling Gemini', async () => {
    expect((await call({ ...req, slot: 'C' })).status).toBe(400);
    expect(generateContent).not.toHaveBeenCalled();
  });
  it('rejects invalid product data', async () => {
    generateContent.mockResolvedValue({
      text: JSON.stringify({ product: { ...product, size: 10 }, confidence: 'high' }),
    });
    expect((await call(req)).status).toBe(502);
  });
  it('keeps demo products distinct and rejects swapped responses', async () => {
    vi.stubEnv('MOCK_AI', 'true');
    const other = await call({ ...req, slot: 'B' });
    expect((await other.clone().json()).product.size).toBe('1 L');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => other),
    );
    await expect(inspectProduct(req)).rejects.toMatchObject({ code: 'MODEL_ERROR' });
  });
});

describe('Clothing inspection', () => {
  const req = {
    task: 'describeClothing',
    slot: 'A',
    requestId: 'r1',
    image: request.image,
  } as const;
  const garment = {
    itemType: 'shirt',
    colors: ['blue', 'white'],
    colorUncertain: false,
    pattern: 'striped',
  };
  it('describes one garment through the client and server', async () => {
    generateContent.mockResolvedValue({
      text: JSON.stringify({ garment, confidence: 'high', issue: null }),
    });
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) => call(JSON.parse(String(init.body)))),
    );
    await expect(inspectClothing(req)).resolves.toMatchObject({ garment, slot: 'A', mock: false });
  });
  it('rejects invalid colors from the model', async () => {
    generateContent.mockResolvedValue({
      text: JSON.stringify({
        garment: { ...garment, colors: 'blue' },
        confidence: 'high',
        issue: null,
      }),
    });
    expect((await call(req)).status).toBe(502);
  });
  it('does not accept the other garment response', async () => {
    vi.stubEnv('MOCK_AI', 'true');
    const other = await call({ ...req, slot: 'B' });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => other),
    );
    await expect(inspectClothing(req)).rejects.toMatchObject({ code: 'MODEL_ERROR' });
  });
  it('offers two local examples without network access', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
    expect((await inspectClothing(req)).garment.pattern).toBe('striped');
    expect((await inspectClothing({ ...req, slot: 'B' })).garment.pattern).toBe('plain');
    expect(fetch).not.toHaveBeenCalled();
  });
});
