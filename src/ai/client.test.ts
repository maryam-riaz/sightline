import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DescribeRequest } from '../../shared/schemas';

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
