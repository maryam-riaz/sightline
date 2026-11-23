/** GET /api/health: quick check that the backend is deployed and which version is live. */
import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(200).json({
    ok: true,
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'dev',
    gemini: Boolean(process.env.GEMINI_API_KEY),
    mock: process.env.MOCK_AI === 'true',
  });
}
