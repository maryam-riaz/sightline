import { z } from 'zod';
import { FramingSchema } from './framing.js';
import { InspectionRequestSchema } from './inspectionSchemas.js';
import { ConfidenceSchema, DescribeResponseSchema } from './schemas.js';

export const ClothingRequestSchema = InspectionRequestSchema.omit({ target: true }).extend({
  task: z.literal('describeClothing'),
});
export type ClothingRequest = z.infer<typeof ClothingRequestSchema>;

export const PATTERNS = [
  'plain',
  'striped',
  'checked',
  'floral',
  'dotted',
  'printed',
  'embroidered',
  'other',
] as const;

export const ClothingFieldsSchema = z.strictObject({
  outcome: z.enum(['readable', 'unclear', 'missing', 'multiple']),
  confidence: ConfidenceSchema,
  item: z.string().trim().min(1).max(60).nullable(),
  // Main colour first. "certain" is false when the light could be changing the colour.
  colors: z
    .array(z.strictObject({ name: z.string().trim().min(1).max(30), certain: z.boolean() }))
    .max(4),
  pattern: z.enum(PATTERNS).nullable(),
  framing: FramingSchema.nullable(),
});
export type Garment = z.infer<typeof ClothingFieldsSchema>;

function hasGarment(r: Garment) {
  return r.outcome !== 'readable' || (r.item !== null && r.colors.length > 0);
}
export const ClothingResultSchema = ClothingFieldsSchema.refine(hasGarment);
export const ClothingResponseSchema = ClothingFieldsSchema.extend({
  requestId: ClothingRequestSchema.shape.requestId,
  task: ClothingRequestSchema.shape.task,
  timing: DescribeResponseSchema.shape.timing,
  mock: z.boolean(),
}).refine(hasGarment);
export type ClothingResponse = z.infer<typeof ClothingResponseSchema>;

export function mockClothingResponse(requestId: string): ClothingResponse {
  return {
    requestId,
    task: 'describeClothing',
    outcome: 'readable',
    confidence: 'high',
    item: 'long-sleeved shirt',
    colors: [
      { name: 'navy blue', certain: false },
      { name: 'white', certain: true },
    ],
    pattern: 'striped',
    framing: null,
    timing: { modelMs: 0, totalMs: 0 },
    mock: true,
  };
}
