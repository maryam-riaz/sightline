import type { FindResult, InspectionResponse } from './inspectionSchemas.js';

const examples = {
  visible: { outcome: 'visible', position: 'left', confidence: 'high', framing: null },
  unclear: { outcome: 'unclear', position: null, confidence: 'low', framing: 'hold_still' },
  absent: { outcome: 'absent', position: null, confidence: 'high', framing: 'reframe' },
} satisfies Record<FindResult['outcome'], FindResult>;

/** Use an explicit scenario so tests and demos never depend on the target's name. */
export function mockFindResponse(
  requestId: string,
  scenario: FindResult['outcome'],
): InspectionResponse {
  return {
    requestId,
    task: 'findTarget',
    ...examples[scenario],
    timing: { modelMs: 0, totalMs: 0 },
    mock: true,
  };
}
