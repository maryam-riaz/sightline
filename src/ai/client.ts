/**
 * Frontend client for POST /api/describe. Owner: Member 1 (Gemini backend). Error handling: Member 2.
 * Already handles: timeout, requestId header, response validation, logging, mock mode.
 *
 * TODO (Member 2, error handling):
 *  [ ] decide retry policy (suggested: 1 retry on NETWORK / 5xx, never on TIMEOUT)
 *  [ ] surface RATE_LIMITED distinctly so the app can say "Service busy, try again in a minute"
 */
import { CONFIG } from '../../shared/config';
import { mockDescribeResponse } from '../../shared/mock';
import {
  DescribeResponseSchema,
  ErrorResponseSchema,
  type DescribeRequest,
  type DescribeResponse,
  type ErrorCode,
} from '../../shared/schemas';
import { log } from '../lib/logger';

export class DescribeError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public requestId: string,
  ) {
    super(message);
  }
}

const USE_MOCK = import.meta.env?.VITE_USE_MOCK_API === 'true';

export async function describeImage(req: DescribeRequest): Promise<DescribeResponse> {
  const started = performance.now();
  log.info('api.request', {
    requestId: req.requestId,
    mode: req.mode,
    detail: req.detail,
    imageChars: req.image.length,
    mock: USE_MOCK,
  });

  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 700)); // feel like a real network call
    const res = mockDescribeResponse(req.requestId, req.mode, req.detail);
    log.info('api.response', {
      requestId: req.requestId,
      clientMs: Math.round(performance.now() - started),
      mock: true,
    });
    return res;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);

  try {
    const httpRes = await fetch('/api/describe', {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CONFIG.REQUEST_ID_HEADER]: req.requestId },
      body: JSON.stringify(req),
      signal: controller.signal,
    });
    const body: unknown = await httpRes.json().catch((err: unknown) => {
      if (controller.signal.aborted) throw err;
      return null;
    });
    const clientMs = Math.round(performance.now() - started);

    if (!httpRes.ok) {
      const parsed = ErrorResponseSchema.safeParse(body);
      const code: ErrorCode = parsed.success ? parsed.data.error.code : 'INTERNAL';
      const message = parsed.success ? parsed.data.error.message : `HTTP ${httpRes.status}`;
      log.error('api.error', {
        requestId: req.requestId,
        status: httpRes.status,
        code,
        message,
        clientMs,
      });
      throw new DescribeError(code, message, req.requestId);
    }

    const parsed = DescribeResponseSchema.safeParse(body);
    if (!parsed.success) {
      log.error('api.error', {
        requestId: req.requestId,
        code: 'MODEL_ERROR',
        message: 'response failed schema',
        issues: parsed.error.issues.slice(0, 3),
      });
      throw new DescribeError('MODEL_ERROR', 'Unexpected response from server', req.requestId);
    }

    log.info('api.response', {
      requestId: req.requestId,
      clientMs,
      serverMs: parsed.data.timing.totalMs,
      modelMs: parsed.data.timing.modelMs,
      objects: parsed.data.objects.length,
      confidence: parsed.data.confidence,
      imageIssue: parsed.data.imageIssue,
    });
    return parsed.data;
  } catch (err) {
    if (err instanceof DescribeError) throw err;
    const aborted = controller.signal.aborted || (err as Error).name === 'AbortError';
    const code: ErrorCode = aborted ? 'TIMEOUT' : 'NETWORK';
    log.error('api.error', { requestId: req.requestId, code, message: (err as Error).message });
    throw new DescribeError(code, (err as Error).message, req.requestId);
  } finally {
    clearTimeout(timer);
  }
}
