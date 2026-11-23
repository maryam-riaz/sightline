/**
 * Crash reporting. Does nothing unless VITE_SENTRY_DSN is set, so local dev
 * works without an account. Owner: Member 2.
 */
import * as Sentry from '@sentry/react';
import { setBreadcrumbHook } from './logger';

export function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;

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
