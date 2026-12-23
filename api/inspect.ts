import type { VercelRequest, VercelResponse } from '@vercel/node';
import { CONFIG } from '../shared/config.js';
import { mockFindResponse } from '../shared/inspectionMock.js';
import { InspectionRequestSchema, type InspectionResponse } from '../shared/inspectionSchemas.js';
import type { ErrorCode } from '../shared/schemas.js';
import { findTarget } from './_lib/find.js';
import { ModelError } from './_lib/gemini.js';
import { slog } from './_lib/log.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const started = Date.now();
  let requestId = 'unknown';
  function fail(status: number, code: ErrorCode, message: string) {
    slog('warn', 'inspect.error', { requestId, code, totalMs: Date.now() - started });
    return res.status(status).json({ requestId, error: { code, message } });
  }

  if (req.method !== 'POST') return fail(400, 'BAD_REQUEST', 'Use POST');
  if (
    typeof req.body?.image === 'string' &&
    req.body.image.length > CONFIG.MAX_IMAGE_BASE64_CHARS
  ) {
    return fail(413, 'IMAGE_TOO_LARGE', 'Image too large');
  }
  const parsed = InspectionRequestSchema.safeParse(req.body);
  if (!parsed.success) return fail(400, 'BAD_REQUEST', 'Invalid inspection request');
  const { task, image, target } = parsed.data;
  requestId = parsed.data.requestId;

  try {
    let body: InspectionResponse;
    if (process.env.MOCK_AI === 'true') {
      body = mockFindResponse(requestId, 'visible');
    } else {
      const { output, modelMs } = await findTarget(image, target);
      body = { requestId, task, ...output, timing: { modelMs, totalMs: 0 }, mock: false };
    }
    body.timing.totalMs = Date.now() - started;
    slog('info', 'inspect.done', { requestId, task, mock: body.mock, ...body.timing });
    return res.status(200).json(body);
  } catch (err) {
    if (err instanceof ModelError) {
      if (err.code === 'RATE_LIMITED') return fail(429, err.code, 'Service busy');
      if (err.code === 'MODEL_ERROR') return fail(502, err.code, 'Could not inspect image');
    }
    return fail(500, 'INTERNAL', 'Inspection unavailable');
  }
}
