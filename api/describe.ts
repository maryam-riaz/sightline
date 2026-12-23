/**
 * POST /api/describe: the only backend endpoint. Owner: Member 1.
 * Already handles: validation, size limit, mock fallback, error shape, structured logs.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { CONFIG } from '../shared/config.js';
import { mockDescribeResponse } from '../shared/mock.js';
import {
  DescribeRequestSchema,
  type DescribeResponse,
  type ErrorCode,
  type ErrorResponse,
} from '../shared/schemas.js';
import { callGemini, ModelError } from './_lib/gemini.js';
import { PROMPT_VERSION } from './_lib/prompts.js';
import { slog } from './_lib/log.js';

const STATUS: Partial<Record<ErrorCode, number>> = {
  BAD_REQUEST: 400,
  IMAGE_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  MODEL_ERROR: 502,
  NOT_IMPLEMENTED: 501,
};

function fail(res: VercelResponse, requestId: string, code: ErrorCode, message: string) {
  const body: ErrorResponse = { requestId, error: { code, message } };
  return res.status(STATUS[code] ?? 500).json(body);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const started = Date.now();
  const headerId = req.headers[CONFIG.REQUEST_ID_HEADER];
  let requestId = (Array.isArray(headerId) ? headerId[0] : headerId) ?? 'unknown';

  if (req.method !== 'POST') return fail(res, requestId, 'BAD_REQUEST', 'Use POST');

  const parsed = DescribeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    slog('warn', 'describe.bad_request', { requestId, issues: parsed.error.issues.slice(0, 3) });
    return fail(res, requestId, 'BAD_REQUEST', 'Invalid request body');
  }
  const { image, mode, detail } = parsed.data;
  requestId = parsed.data.requestId;

  if (image.length > CONFIG.MAX_IMAGE_BASE64_CHARS) {
    slog('warn', 'describe.too_large', { requestId, imageChars: image.length });
    return fail(res, requestId, 'IMAGE_TOO_LARGE', 'Image too large');
  }

  const useMock = process.env.MOCK_AI === 'true' || !process.env.GEMINI_API_KEY;
  slog('info', 'describe.start', {
    requestId,
    mode,
    detail,
    imageChars: image.length,
    mock: useMock,
    prompt: PROMPT_VERSION,
  });

  try {
    let body: DescribeResponse;
    let droppedObjects = 0;
    if (useMock) {
      body = mockDescribeResponse(requestId, mode, detail);
    } else {
      try {
        const { output, modelMs } = await callGemini(image, mode, detail);
        // Read mode returns no objects, even if the model sends some (Member 2, read-v0.3).
        const objects = mode === 'read' ? [] : output.objects;
        droppedObjects = output.objects.length - objects.length;
        body = {
          requestId,
          mode,
          ...output,
          objects,
          timing: { modelMs, totalMs: 0 },
          mock: false,
        };
      } catch (err) {
        // Until Gemini is wired up, keep the app usable end to end.
        if (err instanceof ModelError && err.code === 'NOT_IMPLEMENTED') {
          slog('warn', 'describe.mock_fallback', { requestId, reason: err.message });
          body = mockDescribeResponse(requestId, mode, detail);
        } else throw err;
      }
    }
    body.timing.totalMs = Date.now() - started;
    slog('info', 'describe.done', {
      requestId,
      totalMs: body.timing.totalMs,
      modelMs: body.timing.modelMs,
      objects: body.objects.length,
      droppedObjects,
      confidence: body.confidence,
      imageIssue: body.imageIssue,
      mock: body.mock,
    });
    res.setHeader('x-prompt-version', PROMPT_VERSION);
    return res.status(200).json(body);
  } catch (err) {
    const code: ErrorCode = err instanceof ModelError ? err.code : 'INTERNAL';
    slog('error', 'describe.error', {
      requestId,
      code,
      message: (err as Error).message,
      totalMs: Date.now() - started,
    });
    return fail(
      res,
      requestId,
      code,
      code === 'INTERNAL' ? 'Internal error' : (err as Error).message,
    );
  }
}
