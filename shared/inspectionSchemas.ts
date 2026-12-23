import { z } from 'zod';
import { ConfidenceSchema, DescribeResponseSchema } from './schemas.js';

export const InspectionRequestSchema = z.strictObject({
  requestId: z.string().trim().min(1).max(128),
  task: z.literal('findTarget'),
  image: z.base64().min(1),
  target: z.string().trim().min(1).max(80),
});
export type InspectionRequest = z.infer<typeof InspectionRequestSchema>;

// Keep Gemini's shape flat. Validate relationships between fields on both sides of the API.
export const FindFieldsSchema = z.strictObject({
  outcome: z.enum(['visible', 'unclear', 'absent']),
  position: z.enum(['left', 'center', 'right']).nullable(),
  confidence: ConfidenceSchema,
  framing: z.enum(['hold_still', 'add_light', 'reduce_glare', 'reframe']).nullable(),
});
export type FindResult = z.infer<typeof FindFieldsSchema>;

function consistentLocation(result: FindResult) {
  if (result.outcome === 'visible') {
    return result.confidence === 'high' && result.position !== null;
  }
  return result.position === null && (result.outcome !== 'unclear' || result.confidence === 'low');
}

export const FindResultSchema = FindFieldsSchema.refine(consistentLocation, {
  message: 'Only a clearly visible target can have a position',
});

export const InspectionResponseSchema = FindFieldsSchema.extend({
  requestId: InspectionRequestSchema.shape.requestId,
  task: InspectionRequestSchema.shape.task,
  timing: DescribeResponseSchema.shape.timing,
  mock: z.boolean(),
}).refine(consistentLocation, { message: 'Inconsistent target visibility and position' });
export type InspectionResponse = z.infer<typeof InspectionResponseSchema>;
