import { z } from 'zod';
import { FramingSchema } from './framing.js';
import { InspectionRequestSchema } from './inspectionSchemas.js';
import { ConfidenceSchema, DescribeResponseSchema } from './schemas.js';

export const ApplianceRequestSchema = InspectionRequestSchema.omit({ target: true }).extend({
  task: z.literal('inspectAppliance'),
});
export type ApplianceRequest = z.infer<typeof ApplianceRequestSchema>;

// What is printed and what is lit or selected are separate facts: "Quick Wash" on the panel
// doesn't mean Quick Wash is chosen.
export const ControlSchema = z.strictObject({
  label: z.string().trim().min(1).max(60),
  row: z.enum(['top', 'middle', 'bottom']),
  column: z.enum(['left', 'center', 'right']),
  state: z.enum(['lit', 'selected', 'unlit', 'unclear']),
});
export type Control = z.infer<typeof ControlSchema>;

export const ApplianceFieldsSchema = z.strictObject({
  outcome: z.enum(['readable', 'unclear', 'missing']),
  confidence: ConfidenceSchema,
  display: z.string().trim().min(1).max(80).nullable(),
  controls: z.array(ControlSchema).max(20),
  framing: FramingSchema.nullable(),
});

function hasContent(r: z.infer<typeof ApplianceFieldsSchema>) {
  return r.outcome !== 'readable' || r.display !== null || r.controls.length > 0;
}
export const ApplianceResultSchema = ApplianceFieldsSchema.refine(hasContent);
export const ApplianceResponseSchema = ApplianceFieldsSchema.extend({
  requestId: ApplianceRequestSchema.shape.requestId,
  task: ApplianceRequestSchema.shape.task,
  timing: DescribeResponseSchema.shape.timing,
  mock: z.boolean(),
}).refine(hasContent);
export type ApplianceResponse = z.infer<typeof ApplianceResponseSchema>;

export function mockApplianceResponse(requestId: string): ApplianceResponse {
  return {
    requestId,
    task: 'inspectAppliance',
    outcome: 'readable',
    confidence: 'high',
    display: '0:30',
    controls: [
      { label: 'Quick Wash', row: 'top', column: 'left', state: 'lit' },
      { label: 'Cotton', row: 'top', column: 'right', state: 'unlit' },
      { label: 'Start / Pause', row: 'bottom', column: 'right', state: 'unclear' },
    ],
    framing: null,
    timing: { modelMs: 0, totalMs: 0 },
    mock: true,
  };
}
