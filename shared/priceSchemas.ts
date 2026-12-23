import { z } from 'zod';
import { InspectionRequestSchema } from './inspectionSchemas.js';
import { ConfidenceSchema, DescribeResponseSchema } from './schemas.js';

export const PriceRequestSchema = InspectionRequestSchema.omit({ target: true }).extend({
  task: z.literal('readPrice'),
  source: z.enum(['tag', 'receipt']),
});
export type PriceRequest = z.infer<typeof PriceRequestSchema>;

export const PriceFieldsSchema = z.strictObject({
  outcome: z.enum(['readable', 'unclear', 'multiple', 'missing', 'unsupported']),
  confidence: ConfidenceSchema,
  printed: z.string().nullable(),
});

// Accept printed whole PKR amounts, including thousands separators and zero paisa.
export function printedRupees(text: string | null): number | null {
  if (!text || !/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.00?)?$/.test(text)) return null;
  const amount = Number(text.replaceAll(',', ''));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

function validPrice(result: z.infer<typeof PriceFieldsSchema>) {
  if (result.outcome !== 'readable') return result.printed === null;
  return result.confidence === 'high' && printedRupees(result.printed) !== null;
}
export const PriceResultSchema = PriceFieldsSchema.refine(validPrice);
export const PriceResponseSchema = PriceFieldsSchema.extend({
  requestId: PriceRequestSchema.shape.requestId,
  task: PriceRequestSchema.shape.task,
  source: PriceRequestSchema.shape.source,
  timing: DescribeResponseSchema.shape.timing,
  mock: z.boolean(),
}).refine(validPrice);
export type PriceResponse = z.infer<typeof PriceResponseSchema>;

export function mockPriceResponse({ requestId, source }: PriceRequest): PriceResponse {
  return {
    task: 'readPrice',
    source,
    requestId,
    outcome: 'readable',
    printed: '370',
    confidence: 'high',
    mock: true,
    timing: { modelMs: 0, totalMs: 0 },
  };
}
