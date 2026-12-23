import { z } from 'zod';
import { InspectionRequestSchema } from './inspectionSchemas.js';
import { ConfidenceSchema, DescribeResponseSchema } from './schemas.js';

export const ProductRequestSchema = InspectionRequestSchema.omit({ target: true }).extend({
  task: z.literal('readProductFields'),
  slot: z.enum(['A', 'B']),
});
export type ProductRequest = z.infer<typeof ProductRequestSchema>;
export type Slot = ProductRequest['slot'];

// Null means absent or unreadable. Preserve units and currency as printed.
const printed = (max: number) => z.string().trim().min(1).max(max).nullable();
export const ProductSchema = z.strictObject({
  name: printed(80),
  size: printed(40),
  price: printed(40),
  expiry: printed(50),
  ingredients: printed(240),
});
export type Product = z.infer<typeof ProductSchema>;
export const ProductFieldsSchema = z.strictObject({
  confidence: ConfidenceSchema,
  product: ProductSchema,
});
export const ProductResponseSchema = ProductFieldsSchema.extend({
  requestId: ProductRequestSchema.shape.requestId,
  task: ProductRequestSchema.shape.task,
  slot: ProductRequestSchema.shape.slot,
  timing: DescribeResponseSchema.shape.timing,
  mock: z.boolean(),
});
export type ProductResponse = z.infer<typeof ProductResponseSchema>;
export function mockProductResponse({ requestId, slot, task }: ProductRequest): ProductResponse {
  return {
    requestId,
    slot,
    task,
    confidence: 'high',
    mock: true,
    timing: { modelMs: 0, totalMs: 0 },
    product:
      slot === 'A'
        ? {
            name: 'Orange juice',
            size: '500 mL',
            price: 'Rs 150',
            expiry: null,
            ingredients: 'Orange juice, water',
          }
        : {
            name: 'Apple juice',
            size: '1 L',
            price: 'PKR 250',
            expiry: 'EXP 2027-02-20',
            ingredients: 'Apple juice, water',
          },
  };
}
