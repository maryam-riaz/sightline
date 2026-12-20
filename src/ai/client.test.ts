import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../../shared/config';
import { mockDescribeResponse } from '../../shared/mock';
import type { DescribeRequest, ErrorCode } from '../../shared/schemas';

const request: DescribeRequest = {
  requestId: 'test-request',
  image: 'ZmFrZQ==',
  mode: 'describe',
  detail: 'short',
};

describe('describeImage timeout classification', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_USE_MOCK_API', 'false');
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each(['headers', 'body'])('reports TIMEOUT while waiting for response %s', async (phase) => {
    const fetchMock = vi.fn((_url: string, { signal }: { signal: AbortSignal }) => {
      if (phase === 'headers') {
        return new Promise<Response>((_, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        });
      }

      // Return the headers immediately, then wait indefinitely for the body.
      const body = new ReadableStream({
        start(controller) {
          signal.addEventListener('abort', () => controller.error(signal.reason), { once: true });
        },
      });
      return Promise.resolve(new Response(body));
    });
    vi.stubGlobal('fetch', fetchMock);
    const { describeImage } = await import('./client');
    const settled = vi.fn();
    const result = describeImage(request).then(settled, settled);

    await vi.advanceTimersByTimeAsync(5999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(false);
    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await result;
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    expect(settled).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'TIMEOUT', requestId: request.requestId }),
    );
  });

  it('keeps MODEL_ERROR for a malformed response received before the cutoff', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('not JSON')));
    const { describeImage } = await import('./client');

    await expect(describeImage(request)).rejects.toMatchObject({
      code: 'MODEL_ERROR',
      requestId: request.requestId,
    });
    expect(vi.getTimerCount()).toBe(0);
  });
});

/** A valid server reply. */
const okReply = () =>
  new Response(JSON.stringify(mockDescribeResponse(request.requestId, 'describe', 'short')));
/** A server error reply in the shared error format. */
const errorReply = (status: number, code: ErrorCode = 'MODEL_ERROR') =>
  new Response(JSON.stringify({ requestId: request.requestId, error: { code, message: 'test' } }), {
    status,
  });
/** Answers after `ms` of (fake) time. */
const after = (ms: number, reply: () => Response) =>
  new Promise<Response>((resolve) => setTimeout(() => resolve(reply()), ms));
/** Never answers; fails when the client aborts. */
const hang = (signal: AbortSignal) =>
  new Promise<Response>((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });

describe('describeImage retry', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_USE_MOCK_API', 'false');
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([500, 502, 503, 504])(
    'retries once, after a short pause, on a %i reply',
    async (status) => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(errorReply(status))
        .mockResolvedValueOnce(okReply());
      vi.stubGlobal('fetch', fetchMock);
      const { describeImage, RETRY_DELAY_MS } = await import('./client');
      const result = describeImage(request);

      await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS - 1);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      await expect(result).resolves.toMatchObject({ requestId: request.requestId });
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it('retries once after a network failure, with the same requestId', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(okReply());
    vi.stubGlobal('fetch', fetchMock);
    const { describeImage, RETRY_DELAY_MS } = await import('./client');
    const result = describeImage(request);

    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS);
    await expect(result).resolves.toMatchObject({ requestId: request.requestId });
    const ids = fetchMock.mock.calls.map(([, init]) => init.headers[CONFIG.REQUEST_ID_HEADER]);
    expect(ids).toEqual([request.requestId, request.requestId]);
  });

  it.each<[number, ErrorCode]>([
    [400, 'BAD_REQUEST'],
    [413, 'IMAGE_TOO_LARGE'],
    [429, 'RATE_LIMITED'],
  ])('never retries a %i reply (%s)', async (status, code) => {
    const fetchMock = vi.fn(() => Promise.resolve(errorReply(status, code)));
    vi.stubGlobal('fetch', fetchMock);
    const { describeImage } = await import('./client');

    await expect(describeImage(request)).rejects.toMatchObject({ code });
    await vi.advanceTimersByTimeAsync(CONFIG.REQUEST_TIMEOUT_MS);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('never retries a malformed reply', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response('not JSON')));
    vi.stubGlobal('fetch', fetchMock);
    const { describeImage } = await import('./client');

    await expect(describeImage(request)).rejects.toMatchObject({ code: 'MODEL_ERROR' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries only once and reports the second error', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(errorReply(503, 'INTERNAL'))
      .mockResolvedValueOnce(errorReply(502, 'MODEL_ERROR'));
    vi.stubGlobal('fetch', fetchMock);
    const { describeImage } = await import('./client');
    const settled = vi.fn();
    const result = describeImage(request).then(settled, settled);

    await vi.advanceTimersByTimeAsync(CONFIG.REQUEST_TIMEOUT_MS);
    await result;
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(settled).toHaveBeenCalledWith(expect.objectContaining({ code: 'MODEL_ERROR' }));
  });

  it('ends as TIMEOUT at the usual cutoff when the retry runs past it', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() => after(1000, () => errorReply(503)))
      .mockImplementationOnce((_url: string, { signal }: { signal: AbortSignal }) => hang(signal));
    vi.stubGlobal('fetch', fetchMock);
    const { describeImage, RETRY_DELAY_MS } = await import('./client');
    const settled = vi.fn();
    const result = describeImage(request).then(settled, settled);

    await vi.advanceTimersByTimeAsync(1000 + RETRY_DELAY_MS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(CONFIG.REQUEST_TIMEOUT_MS - 1 - 1000 - RETRY_DELAY_MS);
    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await result;
    expect(fetchMock.mock.calls[1][1].signal.aborted).toBe(true);
    // TIMEOUT is spoken as "This is taking longer than usual. Please try again."
    expect(settled).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'TIMEOUT', requestId: request.requestId }),
    );
  });

  it('retries a late failure only if the retry can still finish in time', async () => {
    const { RETRY_DELAY_MS, MIN_RETRY_BUDGET_MS } = await import('./client');
    // The latest moment a failure is still retried: the pause and a full second still fit.
    const lastChance = CONFIG.REQUEST_TIMEOUT_MS - RETRY_DELAY_MS - MIN_RETRY_BUDGET_MS;

    for (const [failsAt, calls] of [
      [lastChance, 2],
      [lastChance + 100, 1],
    ]) {
      vi.resetModules();
      const fetchMock = vi
        .fn()
        .mockImplementationOnce(() => after(failsAt, () => errorReply(503, 'MODEL_ERROR')))
        .mockResolvedValueOnce(okReply());
      vi.stubGlobal('fetch', fetchMock);
      const { describeImage } = await import('./client');
      const settled = vi.fn();
      const result = describeImage(request).then(settled, settled);

      await vi.advanceTimersByTimeAsync(CONFIG.REQUEST_TIMEOUT_MS);
      await result;
      expect(fetchMock).toHaveBeenCalledTimes(calls);
      if (calls === 1) {
        // No retry: the real error is reported, not a timeout.
        expect(settled).toHaveBeenCalledWith(expect.objectContaining({ code: 'MODEL_ERROR' }));
      } else {
        expect(settled).toHaveBeenCalledWith(expect.objectContaining({ mock: true }));
      }
    }
  });

  it('never retries its own timeout', async () => {
    const fetchMock = vi.fn((_url: string, { signal }: { signal: AbortSignal }) => hang(signal));
    vi.stubGlobal('fetch', fetchMock);
    const { describeImage } = await import('./client');
    const settled = vi.fn();
    const result = describeImage(request).then(settled, settled);

    await vi.advanceTimersByTimeAsync(CONFIG.REQUEST_TIMEOUT_MS);
    await result;
    await vi.advanceTimersByTimeAsync(CONFIG.REQUEST_TIMEOUT_MS);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(settled).toHaveBeenCalledWith(expect.objectContaining({ code: 'TIMEOUT' }));
  });

  it('logs a retried failure as a warning, so only real failures reach Sentry', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(errorReply(503))
      .mockResolvedValueOnce(okReply());
    vi.stubGlobal('fetch', fetchMock);
    const { describeImage, RETRY_DELAY_MS } = await import('./client');
    const { getLogs } = await import('../lib/logger');
    const result = describeImage(request);

    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS);
    await result;
    const api = getLogs().filter((e) => e.event === 'api.error' || e.event === 'api.response');
    expect(api.map((e) => [e.level, e.event])).toEqual([
      ['warn', 'api.error'],
      ['info', 'api.response'],
    ]);
    expect(api[0].data).toMatchObject({ status: 503, attempt: 1, willRetry: true });
    expect(api[1].data).toMatchObject({ attempts: 2 });
  });
});
