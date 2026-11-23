/**
 * Numbers every track agrees on. Change them here only (and tell the team).
 */
export const CONFIG = {
  /** Frontend gives up on /api/describe after this long and says "taking longer than usual". */
  REQUEST_TIMEOUT_MS: 6000,
  /** Photos are shrunk to this width before upload (biggest latency win). */
  IMAGE_MAX_WIDTH: 768,
  JPEG_QUALITY: 0.7,
  /** Server rejects base64 payloads bigger than this (~1.5 MB of base64). */
  MAX_IMAGE_BASE64_CHARS: 2_000_000,
  /** Logger keeps this many most-recent events in localStorage. */
  LOG_BUFFER_SIZE: 500,
  /** Header that carries the requestId from browser to server. */
  REQUEST_ID_HEADER: 'x-request-id',
} as const;
