import {
  ClothingRequestSchema,
  ClothingResponseSchema,
  mockClothingResponse,
  type ClothingRequest,
} from '../../shared/clothingSchemas';
import {
  ApplianceRequestSchema,
  ApplianceResponseSchema,
  mockApplianceResponse,
  type ApplianceRequest,
} from '../../shared/applianceSchemas';
import {
  ProductRequestSchema,
  ProductResponseSchema,
  mockProductResponse,
  type ProductRequest,
} from '../../shared/productSchemas';
import {
  BanknoteRequestSchema,
  BanknoteResponseSchema,
  mockBanknoteResponse,
  type BanknoteRequest,
} from '../../shared/banknoteSchemas';
import {
  PriceRequestSchema,
  PriceResponseSchema,
  mockPriceResponse,
  type PriceRequest,
} from '../../shared/priceSchemas';
import { CONFIG } from '../../shared/config';
import { mockFindResponse } from '../../shared/inspectionMock';
import {
  InspectionRequestSchema,
  InspectionResponseSchema,
  type InspectionRequest,
  type InspectionResponse,
} from '../../shared/inspectionSchemas';
import { log } from '../lib/logger';
import { DescribeError, postImage } from './client';

export async function inspectImage(
  input: InspectionRequest,
  signal?: AbortSignal,
): Promise<InspectionResponse> {
  if (input.image.length > CONFIG.MAX_IMAGE_BASE64_CHARS) {
    throw new DescribeError('IMAGE_TOO_LARGE', 'Image too large', input.requestId);
  }
  const parsed = InspectionRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new DescribeError('BAD_REQUEST', 'Invalid inspection request', input.requestId);
  }
  const req = parsed.data;
  const mock = import.meta.env.VITE_USE_MOCK_API === 'true';
  log.info('api.request', {
    requestId: req.requestId,
    task: req.task,
    imageChars: req.image.length,
    mock,
  });
  if (mock) return mockFindResponse(req.requestId, 'visible');
  return postImage('/api/inspect', req, InspectionResponseSchema, signal);
}

export async function inspectPrice(input: PriceRequest, signal?: AbortSignal) {
  if (input.image.length > CONFIG.MAX_IMAGE_BASE64_CHARS)
    throw new DescribeError('IMAGE_TOO_LARGE', 'Image too large', input.requestId);
  const parsed = PriceRequestSchema.safeParse(input);
  if (!parsed.success)
    throw new DescribeError('BAD_REQUEST', 'Invalid price request', input.requestId);
  const req = parsed.data;
  const mock = import.meta.env.VITE_USE_MOCK_API === 'true';
  log.info('api.request', { requestId: req.requestId, task: req.task, source: req.source, mock });
  if (mock) return mockPriceResponse(req);
  const response = await postImage('/api/inspect', req, PriceResponseSchema, signal);
  if (response.source !== req.source)
    throw new DescribeError('MODEL_ERROR', 'Unexpected price source', req.requestId);
  return response;
}

export async function inspectBanknote(input: BanknoteRequest, signal?: AbortSignal) {
  if (input.image.length > CONFIG.MAX_IMAGE_BASE64_CHARS)
    throw new DescribeError('IMAGE_TOO_LARGE', 'Image too large', input.requestId);
  const parsed = BanknoteRequestSchema.safeParse(input);
  if (!parsed.success)
    throw new DescribeError('BAD_REQUEST', 'Invalid banknote request', input.requestId);
  const req = parsed.data;
  const mock = import.meta.env.VITE_USE_MOCK_API === 'true';
  log.info('api.request', { requestId: req.requestId, task: req.task, mock });
  if (mock) return mockBanknoteResponse(req.requestId);
  return postImage('/api/inspect', req, BanknoteResponseSchema, signal);
}

export async function inspectProduct(input: ProductRequest, signal?: AbortSignal) {
  if (input.image.length > CONFIG.MAX_IMAGE_BASE64_CHARS)
    throw new DescribeError('IMAGE_TOO_LARGE', 'Image too large', input.requestId);
  const parsed = ProductRequestSchema.safeParse(input);
  if (!parsed.success)
    throw new DescribeError('BAD_REQUEST', 'Invalid product request', input.requestId);
  const req = parsed.data;
  const mock = import.meta.env.VITE_USE_MOCK_API === 'true';
  log.info('api.request', { requestId: req.requestId, task: req.task, mock });
  if (mock) return mockProductResponse(req);
  const result = await postImage('/api/inspect', req, ProductResponseSchema, signal);
  if (result.slot !== req.slot)
    throw new DescribeError('MODEL_ERROR', 'Unexpected product slot', req.requestId);
  return result;
}

export async function inspectAppliance(input: ApplianceRequest, signal?: AbortSignal) {
  if (input.image.length > CONFIG.MAX_IMAGE_BASE64_CHARS)
    throw new DescribeError('IMAGE_TOO_LARGE', 'Image too large', input.requestId);
  const parsed = ApplianceRequestSchema.safeParse(input);
  if (!parsed.success)
    throw new DescribeError('BAD_REQUEST', 'Invalid appliance request', input.requestId);
  const req = parsed.data;
  const mock = import.meta.env.VITE_USE_MOCK_API === 'true';
  log.info('api.request', { requestId: req.requestId, task: req.task, mock });
  if (mock) return mockApplianceResponse(req.requestId);
  return postImage('/api/inspect', req, ApplianceResponseSchema, signal);
}

export async function describeClothing(input: ClothingRequest, signal?: AbortSignal) {
  if (input.image.length > CONFIG.MAX_IMAGE_BASE64_CHARS)
    throw new DescribeError('IMAGE_TOO_LARGE', 'Image too large', input.requestId);
  const parsed = ClothingRequestSchema.safeParse(input);
  if (!parsed.success)
    throw new DescribeError('BAD_REQUEST', 'Invalid clothing request', input.requestId);
  const req = parsed.data;
  const mock = import.meta.env.VITE_USE_MOCK_API === 'true';
  log.info('api.request', { requestId: req.requestId, task: req.task, mock });
  if (mock) return mockClothingResponse(req.requestId);
  return postImage('/api/inspect', req, ClothingResponseSchema, signal);
}
