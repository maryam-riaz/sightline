/**
 * THE CONTRACT between the frontend (src/, all members) and the backend (api/, Member 1).
 * Both sides validate against these schemas, so a mismatch fails loudly in dev,
 * not silently during the user study.
 *
 * Owner: Member 1 (Gemini backend). Changes need a PR that the whole team reviews.
 */
import { z } from 'zod';

export const ModeSchema = z.enum(['describe', 'read']);
export type Mode = z.infer<typeof ModeSchema>;

export const DetailSchema = z.enum(['short', 'detailed']);
export type Detail = z.infer<typeof DetailSchema>;

/** Clock position relative to where the camera points. 12 = straight ahead. */
export const ClockDirectionSchema = z.number().int().min(1).max(12);

export const DistanceSchema = z.enum(['near', 'medium', 'far', 'unknown']);
export const ConfidenceSchema = z.enum(['high', 'low']);

export const SceneObjectSchema = z.object({
  name: z.string().min(1),
  direction: ClockDirectionSchema,
  distance: DistanceSchema,
  confidence: ConfidenceSchema,
});
export type SceneObject = z.infer<typeof SceneObjectSchema>;

// ---------- POST /api/describe ----------

export const DescribeRequestSchema = z.object({
  /** JPEG as base64, WITHOUT the "data:image/jpeg;base64," prefix. */
  image: z.string().min(1),
  mode: ModeSchema,
  detail: DetailSchema,
  requestId: z.string().min(1),
});
export type DescribeRequest = z.infer<typeof DescribeRequestSchema>;

/** Why the image could not be described well. null = image was fine. */
export const ImageIssueSchema = z
  .enum(['too_dark', 'blurry', 'nothing_visible', 'no_text_found'])
  .nullable();
export type ImageIssue = z.infer<typeof ImageIssueSchema>;

export const DescribeResponseSchema = z.object({
  requestId: z.string(),
  mode: ModeSchema,
  /** One-sentence overview of the scene (describe mode). */
  summary: z.string(),
  /** Up to 3 objects for "short", up to 6 for "detailed". Empty in read mode. */
  objects: z.array(SceneObjectSchema),
  /** Text found in the image (read mode). null if none. */
  text: z.string().nullable(),
  /** Overall confidence; "low" makes the app say "I think…". */
  confidence: ConfidenceSchema,
  imageIssue: ImageIssueSchema,
  /** Server-side timing, for logs and the report. */
  timing: z.object({ modelMs: z.number(), totalMs: z.number() }),
  /** True if the server returned canned data instead of calling Gemini. */
  mock: z.boolean(),
});
export type DescribeResponse = z.infer<typeof DescribeResponseSchema>;

// ---------- Errors ----------

export const ErrorCodeSchema = z.enum([
  'BAD_REQUEST', // request failed validation
  'IMAGE_TOO_LARGE',
  'RATE_LIMITED', // Gemini quota hit
  'MODEL_ERROR', // Gemini failed or returned unusable output
  'TIMEOUT', // client-side only: request took longer than CONFIG.REQUEST_TIMEOUT_MS
  'NETWORK', // client-side only: offline / fetch failed
  'NOT_IMPLEMENTED',
  'INTERNAL',
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export const ErrorResponseSchema = z.object({
  requestId: z.string(),
  error: z.object({ code: ErrorCodeSchema, message: z.string() }),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
