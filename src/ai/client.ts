import type { ApplianceRequest, ApplianceResponse } from '../../shared/applianceSchemas';
import type { ClothingRequest, ClothingResponse } from '../../shared/clothingSchemas';
import type { ProductRequest, ProductResponse } from '../../shared/productSchemas';
import type { BanknoteRequest, BanknoteResponse } from '../../shared/banknoteSchemas';
/**
 * Frontend client for POST /api/describe. Owner: Member 1 (Gemini backend). Error handling: Member 2.
 * Handles: timeout, one automatic retry, requestId header, response validation, logging, mock mode.
 *
 * Retry (Member 2, DECISIONS.md → AI): one retry, RETRY_DELAY_MS after a network failure or a 5xx
 * reply (Gemini overloaded, server error). Never after a 4xx reply (bad request, image too large, rate
 * limited), a malformed reply or our own timeout. Both tries share ONE deadline, REQUEST_TIMEOUT_MS
 * after the request started, so a retry never makes the user wait longer than before: a retry that runs
 * past it ends as TIMEOUT ("This is taking longer than usual"). With less than MIN_RETRY_BUDGET_MS
 * left, the first error is reported instead, because a retry could not finish in time.
 * Both tries send the same requestId, so one tap is still one trail in the server logs.
 *
 * TODO (Member 2, error handling):
 *  [x] retry policy: 1 retry on NETWORK / 5xx, never on TIMEOUT or 4xx (above)
 *  [x] RATE_LIMITED is distinct: a 429 is not retried and the app says "The service is busy. Please
 *      try again in a minute." (formatError in format.read.ts)
 */
import type { PriceRequest, PriceResponse } from '../../shared/priceSchemas';
import type { ZodType } from 'zod';
import type { InspectionRequest, InspectionResponse } from '../../shared/inspectionSchemas';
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

/**
 * Testing on a laptop with slow uploads: VITE_DEV_TIMEOUT_MS in .env.phone.local (git-ignored) waits
 * longer. Only the dev server reads it, so a build always uses CONFIG.REQUEST_TIMEOUT_MS.
 */
const TIMEOUT_MS =
  (import.meta.env?.DEV && Number(import.meta.env.VITE_DEV_TIMEOUT_MS)) ||
  CONFIG.REQUEST_TIMEOUT_MS;

const USE_MOCK = import.meta.env?.VITE_USE_MOCK_API === 'true';

/** Pause before the one retry: lets a brief network drop or an overloaded model recover. */
export const RETRY_DELAY_MS = 400;
/** No retry with less than this left before the deadline (after the pause): it could not finish. */
export const MIN_RETRY_BUDGET_MS = 1000;

/** One try's outcome. A failure says whether it is worth a retry and what to log. */
type Attempt<T> =
  | { ok: true; data: T; clientMs: number }
  | { ok: false; error: DescribeError; retryable: boolean; details: Record<string, unknown> };

type ImageRequest =
  | DescribeRequest
  | InspectionRequest
  | PriceRequest
  | BanknoteRequest
  | ProductRequest
  | ApplianceRequest
  | ClothingRequest;
type ImageResponse =
  | DescribeResponse
  | InspectionResponse
  | PriceResponse
  | BanknoteResponse
  | ProductResponse
  | ApplianceResponse
  | ClothingResponse;

async function attemptOnce<T extends ImageResponse>(
  url: string,
  req: ImageRequest,
  schema: ZodType<T>,
  signal: AbortSignal,
  started: number,
): Promise<Attempt<T>> {
  try {
    const httpRes = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CONFIG.REQUEST_ID_HEADER]: req.requestId },
      body: JSON.stringify(req),
      signal,
    });
    const body: unknown = await httpRes.json().catch((err: unknown) => {
      if (signal.aborted) throw err;
      return null;
    });
    const clientMs = Math.round(performance.now() - started);

    if (!httpRes.ok) {
      const parsed = ErrorResponseSchema.safeParse(body);
      const code: ErrorCode = parsed.success ? parsed.data.error.code : 'INTERNAL';
      const message = parsed.success ? parsed.data.error.message : `HTTP ${httpRes.status}`;
      return {
        ok: false,
        error: new DescribeError(code, message, req.requestId),
        // 5xx: the server or Gemini failed this time. 4xx: the same request would fail again.
        retryable: httpRes.status >= 500,
        details: { status: httpRes.status, code, message, clientMs },
      };
    }

    const parsed = schema.safeParse(body);
    if (!parsed.success || parsed.data.requestId !== req.requestId) {
      return {
        ok: false,
        error: new DescribeError('MODEL_ERROR', 'Unexpected response from server', req.requestId),
        retryable: false,
        details: {
          code: 'MODEL_ERROR',
          message: 'response failed schema',
          issues: parsed.error?.issues.slice(0, 3),
        },
      };
    }
    return { ok: true, data: parsed.data, clientMs };
  } catch (err) {
    const aborted = signal.aborted || (err as Error).name === 'AbortError';
    const code: ErrorCode = aborted ? 'TIMEOUT' : 'NETWORK';
    const message = (err as Error).message;
    return {
      ok: false,
      error: new DescribeError(code, message, req.requestId),
      // Our own timeout is never retried: the deadline has passed.
      retryable: !aborted,
      details: { code, message },
    };
  }
}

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

  return postImage('/api/describe', req, DescribeResponseSchema);
}

export async function postImage<T extends ImageResponse>(
  url: '/api/describe' | '/api/inspect',
  req: ImageRequest,
  schema: ZodType<T>,
  signal?: AbortSignal,
): Promise<T> {
  const started = performance.now();
  // One deadline for the whole call, retry included: the user never waits longer than before.
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const deadline = Date.now() + TIMEOUT_MS;

  try {
    for (let attempt = 1; ; attempt++) {
      signal?.throwIfAborted();
      const result = await attemptOnce(url, req, schema, controller.signal, started);
      signal?.throwIfAborted();
      if (result.ok) {
        const { data, clientMs } = result;
        log.info('api.response', {
          requestId: req.requestId,
          clientMs,
          serverMs: data.timing.totalMs,
          modelMs: data.timing.modelMs,
          ...('objects' in data
            ? { objects: data.objects.length, imageIssue: data.imageIssue }
            : { task: data.task, mock: data.mock }),
          confidence: data.confidence,
          attempts: attempt,
        });
        return data;
      }

      const retry =
        result.retryable &&
        attempt === 1 &&
        deadline - Date.now() >= RETRY_DELAY_MS + MIN_RETRY_BUDGET_MS;
      if (!retry) {
        log.error('api.error', { requestId: req.requestId, ...result.details, attempt });
        throw result.error;
      }
      // A warning, not an error: if the retry works, nothing went wrong for the user (and Sentry only
      // reports errors).
      log.warn('api.error', {
        requestId: req.requestId,
        ...result.details,
        attempt,
        willRetry: true,
      });
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  } finally {
    signal?.removeEventListener('abort', cancel);
    clearTimeout(timer);
  }
}
