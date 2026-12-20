/**
 * Crash reporting. Does nothing unless VITE_SENTRY_DSN is set, so local dev
 * works without an account. Owner: Member 2. Tests: sentry.test.ts.
 *
 * Check that reports arrive: /dev.html → "send Sentry test error". Without a DSN nothing is sent and
 * the result says so. With the DSN in .env.local (Sentry project → Settings → Client Keys), the test
 * error appears in Sentry → Issues.
 */
import * as Sentry from '@sentry/react';
import { setBreadcrumbHook } from './logger';

let enabled = false;

export function initSentry() {
  // Safe to call twice: the dev bench calls it again before a test error.
  if (enabled) return;
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;
  enabled = true;

  Sentry.init({
    dsn,
    release: __APP_VERSION__,
    environment: import.meta.env.MODE,
    // No Replay / screenshots integration on purpose: the camera may capture private surroundings.
  });

  // Every log entry becomes a breadcrumb, so a crash report shows what happened just before it.
  setBreadcrumbHook((entry) => {
    Sentry.addBreadcrumb({
      category: entry.event,
      level: entry.level === 'warn' ? 'warning' : entry.level,
      data: entry.data,
      timestamp: Date.parse(entry.t) / 1000,
    });
    if (entry.level === 'error') {
      Sentry.captureMessage(`${entry.event}: ${String(entry.data?.message ?? '')}`, 'error');
    }
  });
}

/** True once initSentry() has started Sentry, i.e. a DSN is set. */
export function sentryEnabled(): boolean {
  return enabled;
}

export type SentryTestResult =
  { sent: true; eventId: string; delivered: boolean } | { sent: false; reason: string };

/**
 * Sends one test error, to check that crash reports reach the Sentry project (WORK_SPLIT, Member 2
 * item 7). Without a DSN it is a safe no-op: nothing is sent and the result says why.
 * `delivered`: the report left the phone within 3 s (Sentry's flush), not a receipt from the server.
 */
export async function sendTestError(): Promise<SentryTestResult> {
  initSentry();
  if (!enabled) return { sent: false, reason: 'VITE_SENTRY_DSN is not set' };
  const eventId = Sentry.captureException(new Error('Sightline test error (dev bench)'));
  const delivered = await Sentry.flush(3000);
  return { sent: true, eventId, delivered };
}
