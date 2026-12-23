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

export async function inspectImage(input: InspectionRequest): Promise<InspectionResponse> {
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
  return postImage('/api/inspect', req, InspectionResponseSchema);
}
