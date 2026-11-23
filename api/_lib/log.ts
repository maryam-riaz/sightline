/**
 * Server-side structured logging. One JSON line per event, visible in
 * Vercel dashboard > Project > Logs. Search by requestId to trace one tap end to end.
 * NEVER log the image or the API key.
 */
type Level = 'info' | 'warn' | 'error';

export function slog(level: Level, event: string, data: Record<string, unknown>) {
  const line = JSON.stringify({ t: new Date().toISOString(), level, event, ...data });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line); // eslint-disable-line no-console
}
