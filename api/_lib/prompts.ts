/**
 * Prompt router. Picks the per-mode prompt; don't put prompt text here.
 *   Describe prompt → prompts.describe.ts (Member 1)
 *   Read prompt     → prompts.read.ts     (Member 2)
 *   Shared rules    → prompts.common.ts   (M1 + M2 review)
 */
import type { Detail, Mode } from '../../shared/schemas.js';
import { buildDescribePrompt, DESCRIBE_PROMPT_VERSION } from './prompts.describe.js';
import { buildReadPrompt, READ_PROMPT_VERSION } from './prompts.read.js';

export { DESCRIBE_PROMPT_VERSION, READ_PROMPT_VERSION };

/** Logged with every request, e.g. "describe-v0.1+read-v0.1". */
export const PROMPT_VERSION = `describe-${DESCRIBE_PROMPT_VERSION}+read-${READ_PROMPT_VERSION}`;

export function buildPrompt(mode: Mode, detail: Detail): string {
  return mode === 'read' ? buildReadPrompt(detail) : buildDescribePrompt(detail);
}
