import { z } from 'zod';
import { InspectionRequestSchema } from './inspectionSchemas.js';
import { ConfidenceSchema, DescribeResponseSchema } from './schemas.js';

// State Bank of Pakistan, Current Legal Tender (both commemorative designs are Rs 75).
// https://www.sbp.org.pk/our-operations/rupay-ko-pehchano
export const PKR_NOTES = ['10', '20', '50', '75', '100', '500', '1000', '5000'] as const;

export const BanknoteRequestSchema = InspectionRequestSchema.omit({ target: true }).extend({
  task: z.literal('identifyBanknote'),
});
export type BanknoteRequest = z.infer<typeof BanknoteRequestSchema>;

export const BanknoteFieldsSchema = z.strictObject({
  outcome: z.enum(['readable', 'missing', 'multiple', 'unclear', 'unsupported']),
  confidence: ConfidenceSchema,
  denomination: z.enum(PKR_NOTES).nullable(),
});

function consistentNote(result: z.infer<typeof BanknoteFieldsSchema>) {
  if (result.outcome === 'readable')
    return result.confidence === 'high' && result.denomination !== null;
  return result.denomination === null;
}

export const BanknoteResultSchema = BanknoteFieldsSchema.refine(consistentNote);
export const BanknoteResponseSchema = BanknoteFieldsSchema.extend({
  requestId: BanknoteRequestSchema.shape.requestId,
  task: BanknoteRequestSchema.shape.task,
  timing: DescribeResponseSchema.shape.timing,
  mock: z.boolean(),
}).refine(consistentNote);
export type BanknoteResponse = z.infer<typeof BanknoteResponseSchema>;

export function mockBanknoteResponse(requestId: string): BanknoteResponse {
  return {
    requestId,
    task: 'identifyBanknote',
    outcome: 'readable',
    denomination: '500',
    confidence: 'high',
    mock: true,
    timing: { modelMs: 0, totalMs: 0 },
  };
}
