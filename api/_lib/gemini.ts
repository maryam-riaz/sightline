/**
 * Gemini call. Owner: Member 1.
 *
 * STATUS: NOT IMPLEMENTED. /api/describe falls back to the mock until this works.
 *
 * TODO (Member 1):
 *  [ ] call Gemini with the image + buildPrompt(mode, detail), asking for JSON output
 *  [ ] parse the JSON and validate it with ModelOutputSchema below; on failure throw ModelError('MODEL_ERROR')
 *  [ ] map Gemini 429 / quota errors to ModelError('RATE_LIMITED')
 *  [ ] measure and return modelMs
 *  [ ] model name comes from process.env.GEMINI_MODEL (check the current Flash model + free-tier limits)
 *
 * Starting point (check against the current @google/genai docs):
 *
 *   import { GoogleGenAI } from '@google/genai';
 *   const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
 *   const res = await ai.models.generateContent({
 *     model: process.env.GEMINI_MODEL,
 *     contents: [{ role: 'user', parts: [
 *       { inlineData: { mimeType: 'image/jpeg', data: imageBase64 } },
 *       { text: buildPrompt(mode, detail) },
 *     ]}],
 *     config: { responseMimeType: 'application/json' },
 *   });
 *   const json = JSON.parse(res.text ?? '');
 */
import { z } from 'zod';
import {
  ConfidenceSchema,
  ImageIssueSchema,
  SceneObjectSchema,
  type Detail,
  type ErrorCode,
  type Mode,
} from '../../shared/schemas.js';

/** What we expect the model itself to return (the server adds requestId, timing, etc.). */
export const ModelOutputSchema = z.object({
  summary: z.string(),
  objects: z.array(SceneObjectSchema),
  text: z.string().nullable(),
  confidence: ConfidenceSchema,
  imageIssue: ImageIssueSchema,
});
export type ModelOutput = z.infer<typeof ModelOutputSchema>;

export class ModelError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export async function callGemini(
  _imageBase64: string,
  _mode: Mode,
  _detail: Detail,
): Promise<{ output: ModelOutput; modelMs: number }> {
  throw new ModelError('NOT_IMPLEMENTED', 'Gemini integration not implemented yet');
}
