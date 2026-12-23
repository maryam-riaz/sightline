import { describe, expect, it } from 'vitest';
import { mockFindResponse } from './inspectionMock.js';
import {
  FindResultSchema,
  InspectionRequestSchema,
  InspectionResponseSchema,
} from './inspectionSchemas.js';

const request = { task: 'findTarget', target: ' keys ', image: '/9j/2Q==', requestId: 'r_1' };

describe('Find inspection contract', () => {
  it('trims the target and accepts bare base64 from the camera', () => {
    expect(InspectionRequestSchema.parse(request).target).toBe('keys');
  });

  it.each([
    { target: '  ' },
    { target: 'a'.repeat(81) },
    { image: '' },
    { image: 'data:image/jpeg;base64,/9j/2Q==' },
    { task: 'unknown' },
    { requestId: '' },
  ])('rejects invalid input %o', (invalid) => {
    expect(InspectionRequestSchema.safeParse({ ...request, ...invalid }).success).toBe(false);
  });

  it.each(['visible', 'unclear', 'absent'] as const)('provides a valid %s mock', (scenario) => {
    const reply = InspectionResponseSchema.parse(mockFindResponse(request.requestId, scenario));
    expect(reply).toMatchObject({ requestId: 'r_1', mock: true, outcome: scenario });
    expect(reply.position).toBe(scenario === 'visible' ? 'left' : null);
  });

  it.each([
    { outcome: 'absent', position: 'right', confidence: 'high' },
    { outcome: 'unclear', position: 'left', confidence: 'low' },
    { outcome: 'visible', position: null, confidence: 'high' },
    { outcome: 'visible', position: 'center', confidence: 'low' },
    { outcome: 'visible', position: 'behind', confidence: 'high' },
  ])('rejects unsafe directions from Gemini and the API %o', (invalid) => {
    expect(FindResultSchema.safeParse({ ...invalid, framing: null }).success).toBe(false);
    const reply = { ...mockFindResponse('r_1', 'visible'), ...invalid };
    expect(InspectionResponseSchema.safeParse(reply).success).toBe(false);
  });
});
