/**
 * Gemini call. Owner: Member 1.
 *
 * Sends the photo + prompt to Gemini, asks for JSON that matches the task schema,
 * validates it, and returns it with the time the model took (modelMs).
 *
 * Errors the rest of the app understands (ModelError):
 *  - RATE_LIMITED: Gemini quota / 429
 *  - MODEL_ERROR:  any other Gemini failure, empty reply, bad JSON, or JSON that fails the schema
 *  - INTERNAL:     our own setup is wrong (missing GEMINI_API_KEY or GEMINI_MODEL)
 *
 * Never put the image, the key or the model's text into an error message or a log.
 */
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  ConfidenceSchema,
  ImageIssueSchema,
  SceneObjectSchema,
  type Detail,
  type ErrorCode,
  type Mode,
} from '../../shared/schemas.js';
import { buildPrompt } from './prompts.js';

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

/**
 * The same schema as JSON Schema, so Gemini is told the exact field names and allowed values
 * (the prompt only says "match the schema"). Built once, from ModelOutputSchema, so the two
 * can never drift apart. Gemini does not want the "$schema" key.
 */
const MODEL_JSON_SCHEMA = z.toJSONSchema(ModelOutputSchema) as Record<string, unknown>;
delete MODEL_JSON_SCHEMA.$schema;

/**
 * Read mode (Member 2, read-v0.5): the same schema with imageIssue first, because Gemini writes
 * the fields in the schema's order. The photo's quality is then judged before the text is read, not
 * after it (v0.2 to v0.4 flagged dark or blurry in one length but not the other for the same photo).
 * Only the order changes: the same fields, types and validation, and the same server reply.
 * Describe keeps ModelOutputSchema's order.
 */
const READ_FIELD_ORDER = [
  'imageIssue',
  'summary',
  'objects',
  'text',
  'confidence',
] as const satisfies readonly (keyof ModelOutput)[];
const modelProperties = MODEL_JSON_SCHEMA.properties as Record<string, unknown>;
const READ_JSON_SCHEMA = {
  ...MODEL_JSON_SCHEMA,
  properties: Object.fromEntries(READ_FIELD_ORDER.map((key) => [key, modelProperties[key]])),
  // Gemini's own key for the output order (the SDK documents it for responseJsonSchema).
  propertyOrdering: [...READ_FIELD_ORDER],
};

function httpStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const { status } = err;
    if (typeof status === 'number') return status;
  }
  return undefined;
}

function isQuotaError(err: unknown): boolean {
  if (httpStatus(err) === 429) return true;
  const message = err instanceof Error ? err.message : '';
  return /RESOURCE_EXHAUSTED|quota|rate limit/i.test(message);
}

export async function callGemini(
  imageBase64: string,
  mode: Mode,
  detail: Detail,
): Promise<{ output: ModelOutput; modelMs: number }> {
  return generateStructuredImage(imageBase64, buildPrompt(mode, detail), ModelOutputSchema, {
    responseJsonSchema: mode === 'read' ? READ_JSON_SCHEMA : MODEL_JSON_SCHEMA,
    ...(mode === 'read' ? { temperature: 0 } : {}),
  });
}

export async function generateStructuredImage<T>(
  imageBase64: string,
  prompt: string,
  schema: z.ZodType<T>,
  config: { responseJsonSchema: Record<string, unknown>; temperature?: number },
): Promise<{ output: T; modelMs: number }> {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!apiKey || !model) {
    throw new ModelError('INTERNAL', 'GEMINI_API_KEY or GEMINI_MODEL is not set');
  }

  const ai = new GoogleGenAI({ apiKey });

  // 1. Ask Gemini. Time only the model call.
  const started = performance.now();
  let replyText: string | undefined;
  try {
    const res = await ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [{ inlineData: { mimeType: 'image/jpeg', data: imageBase64 } }, { text: prompt }],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        ...config,
      },
    });
    replyText = res.text;
  } catch (err) {
    if (isQuotaError(err)) {
      throw new ModelError('RATE_LIMITED', 'Gemini quota reached');
    }
    const status = httpStatus(err);
    throw new ModelError('MODEL_ERROR', `Gemini request failed (status ${status ?? 'unknown'})`);
  }
  const modelMs = Math.round(performance.now() - started);

  // 2. Turn the reply into data we trust.
  if (!replyText) {
    throw new ModelError('MODEL_ERROR', 'Gemini returned no text');
  }
  let raw: unknown;
  try {
    raw = JSON.parse(replyText);
  } catch {
    throw new ModelError('MODEL_ERROR', 'Gemini returned invalid JSON');
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ModelError('MODEL_ERROR', 'Gemini output did not match the schema');
  }

  return { output: parsed.data, modelMs };
}
