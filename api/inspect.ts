import {
  ApplianceRequestSchema,
  mockApplianceResponse,
  type ApplianceResponse,
} from '../shared/applianceSchemas.js';
import { inspectAppliance } from './_lib/appliance.js';
import {
  ClothingRequestSchema,
  mockClothingResponse,
  type ClothingResponse,
} from '../shared/clothingSchemas.js';
import { describeClothing } from './_lib/clothing.js';
import {
  ProductRequestSchema,
  mockProductResponse,
  type ProductResponse,
} from '../shared/productSchemas.js';
import { readProductFields } from './_lib/product.js';
import {
  BanknoteRequestSchema,
  mockBanknoteResponse,
  type BanknoteResponse,
} from '../shared/banknoteSchemas.js';
import { identifyBanknote } from './_lib/banknote.js';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import {
  PriceRequestSchema,
  mockPriceResponse,
  type PriceResponse,
} from '../shared/priceSchemas.js';
import { readPrice } from './_lib/price.js';
import { CONFIG } from '../shared/config.js';
import { mockFindResponse } from '../shared/inspectionMock.js';
import { InspectionRequestSchema, type InspectionResponse } from '../shared/inspectionSchemas.js';
import type { ErrorCode } from '../shared/schemas.js';
import { findTarget } from './_lib/find.js';
import { ModelError } from './_lib/gemini.js';
import { slog } from './_lib/log.js';

const requestSchema = z.discriminatedUnion('task', [
  InspectionRequestSchema,
  PriceRequestSchema,
  BanknoteRequestSchema,
  ProductRequestSchema,
  ApplianceRequestSchema,
  ClothingRequestSchema,
]);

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
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) return fail(400, 'BAD_REQUEST', 'Invalid inspection request');
  const { task, image } = parsed.data;
  requestId = parsed.data.requestId;

  try {
    let body:
      | InspectionResponse
      | PriceResponse
      | BanknoteResponse
      | ProductResponse
      | ApplianceResponse
      | ClothingResponse;
    const mock = process.env.MOCK_AI === 'true';
    if (parsed.data.task === 'describeClothing') {
      if (mock) body = mockClothingResponse(requestId);
      else {
        const { output, modelMs } = await describeClothing(image);
        body = {
          requestId,
          task: 'describeClothing',
          ...output,
          timing: { modelMs, totalMs: 0 },
          mock: false,
        };
      }
    } else if (parsed.data.task === 'inspectAppliance') {
      if (mock) body = mockApplianceResponse(requestId);
      else {
        const { output, modelMs } = await inspectAppliance(image);
        body = {
          requestId,
          task: 'inspectAppliance',
          ...output,
          timing: { modelMs, totalMs: 0 },
          mock: false,
        };
      }
    } else if (parsed.data.task === 'readProductFields') {
      if (mock) body = mockProductResponse(parsed.data);
      else {
        const { output, modelMs } = await readProductFields(image);
        body = {
          requestId,
          task: 'readProductFields',
          slot: parsed.data.slot,
          ...output,
          timing: { modelMs, totalMs: 0 },
          mock: false,
        };
      }
    } else if (parsed.data.task === 'identifyBanknote') {
      if (mock) body = mockBanknoteResponse(requestId);
      else {
        const { output, modelMs } = await identifyBanknote(image);
        body = {
          requestId,
          task: 'identifyBanknote',
          ...output,
          timing: { modelMs, totalMs: 0 },
          mock: false,
        };
      }
    } else if (mock) {
      body =
        parsed.data.task === 'readPrice'
          ? mockPriceResponse(parsed.data)
          : mockFindResponse(requestId, 'visible');
    } else if (parsed.data.task === 'readPrice') {
      const { output, modelMs } = await readPrice(parsed.data);
      body = {
        requestId,
        task: 'readPrice',
        source: parsed.data.source,
        ...output,
        timing: { modelMs, totalMs: 0 },
        mock: false,
      };
    } else {
      const { output, modelMs } = await findTarget(image, parsed.data.target);
      body = {
        requestId,
        task: 'findTarget',
        ...output,
        timing: { modelMs, totalMs: 0 },
        mock: false,
      };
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
