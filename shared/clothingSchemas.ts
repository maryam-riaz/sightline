import { z } from 'zod';
import { ProductRequestSchema } from './productSchemas.js';
import { ConfidenceSchema, DescribeResponseSchema } from './schemas.js';

export const ClothingRequestSchema = ProductRequestSchema.extend({
  task: z.literal('describeClothing'),
});
export type ClothingRequest = z.infer<typeof ClothingRequestSchema>;

export const GarmentSchema = z.strictObject({
  itemType: z.string().trim().min(1).max(60).nullable(),
  colors: z.array(z.string().trim().min(1).max(35)).max(4),
  pattern: z.string().trim().min(1).max(70).nullable(),
  colorUncertain: z.boolean(),
});
export type Garment = z.infer<typeof GarmentSchema>;
export const ClothingFieldsSchema = z.strictObject({
  garment: GarmentSchema,
  confidence: ConfidenceSchema,
  issue: z.enum(['lighting', 'cropped', 'multiple', 'background', 'blurred', 'missing']).nullable(),
});
export type ClothingFields = z.infer<typeof ClothingFieldsSchema>;
export const ClothingResponseSchema = ClothingFieldsSchema.extend({
  requestId: ClothingRequestSchema.shape.requestId,
  task: ClothingRequestSchema.shape.task,
  slot: ClothingRequestSchema.shape.slot,
  timing: DescribeResponseSchema.shape.timing,
  mock: z.boolean(),
});
export type ClothingResponse = z.infer<typeof ClothingResponseSchema>;
export function mockClothingResponse({ task, requestId, slot }: ClothingRequest): ClothingResponse {
  return {
    task,
    requestId,
    slot,
    confidence: 'high',
    issue: null,
    mock: true,
    timing: { totalMs: 0, modelMs: 0 },
    garment:
      slot === 'A'
        ? {
            itemType: 'shirt',
            colors: ['blue', 'white'],
            pattern: 'striped',
            colorUncertain: false,
          }
        : { itemType: 'trousers', colors: ['black'], pattern: 'plain', colorUncertain: false },
  };
}
