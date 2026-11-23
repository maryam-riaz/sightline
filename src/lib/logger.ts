/**
 * Structured client logger. EVERYONE uses this instead of console.log.
 *
 *   import { log } from '../lib/logger';
 *   log.info('api.response', { requestId, ms: 812 });
 *   log.error('camera.error', { message: err.message });
 *
 * What it does:
 *  - every entry gets a timestamp, sessionId, app version and level
 *  - keeps the last CONFIG.LOG_BUFFER_SIZE entries in localStorage (survives refresh/crash)
 *  - mirrors to the browser console (debug level only when ?debug=1)
 *  - forwards warn/error to Sentry as breadcrumbs (see sentry.ts)
 *  - notifies subscribers (the on-screen debug panel)
 *  - exportLogs() downloads everything as JSON
 *
 * NEVER log: images / base64, API keys, full model prompts with user data.
 * Owner: Member 2.
 */
import { CONFIG } from '../../shared/config';
import type { LogEventName } from '../../shared/events';
import { newId } from './ids';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  t: string; // ISO timestamp
  level: LogLevel;
  event: LogEventName;
  sessionId: string;
  version: string;
  data?: Record<string, unknown>;
}

const STORAGE_KEY = 'sightline.logs';
const LEVEL_ORDER: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

const sessionId = newId('s');
const version = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
type Listener = (entry: LogEntry) => void;
const listeners = new Set<Listener>();
let breadcrumbHook: ((entry: LogEntry) => void) | null = null;

function hasStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false; // some private modes throw on access
  }
}

let buffer: LogEntry[] = loadBuffer();

function loadBuffer(): LogEntry[] {
  if (!hasStorage()) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LogEntry[]) : [];
  } catch {
    return [];
  }
}

function persist() {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(buffer));
  } catch {
    // Storage full: drop the oldest half and try once more.
    buffer = buffer.slice(Math.floor(buffer.length / 2));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(buffer));
    } catch {
      /* give up silently; logging must never crash the app */
    }
  }
}

export function isDebugMode(): boolean {
  if (typeof window === 'undefined') return false;
  const fromUrl = new URLSearchParams(window.location.search).get('debug');
  if (fromUrl !== null && hasStorage()) {
    try {
      localStorage.setItem('sightline.debug', fromUrl === '0' ? '0' : '1');
    } catch {
      /* ignore */
    }
  }
  if (fromUrl !== null) return fromUrl !== '0';
  try {
    return hasStorage() && localStorage.getItem('sightline.debug') === '1';
  } catch {
    return false;
  }
}

const minConsoleLevel: LogLevel = isDebugMode() ? 'debug' : 'info';

function write(level: LogLevel, event: LogEventName, data?: Record<string, unknown>) {
  const entry: LogEntry = { t: new Date().toISOString(), level, event, sessionId, version, data };
  buffer.push(entry);
  if (buffer.length > CONFIG.LOG_BUFFER_SIZE) buffer = buffer.slice(-CONFIG.LOG_BUFFER_SIZE);
  persist();

  if (LEVEL_ORDER[level] >= LEVEL_ORDER[minConsoleLevel]) {
    const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.info; // eslint-disable-line no-console
    fn(`[${level}] ${event}`, data ?? '');
  }
  if (breadcrumbHook) breadcrumbHook(entry);
  listeners.forEach((l) => l(entry));
}

export const log = {
  debug: (event: LogEventName, data?: Record<string, unknown>) => write('debug', event, data),
  info: (event: LogEventName, data?: Record<string, unknown>) => write('info', event, data),
  warn: (event: LogEventName, data?: Record<string, unknown>) => write('warn', event, data),
  error: (event: LogEventName, data?: Record<string, unknown>) => write('error', event, data),
};

export function getLogs(): readonly LogEntry[] {
  return buffer;
}

export function clearLogs() {
  buffer = [];
  persist();
}

export function getSessionId() {
  return sessionId;
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Used by sentry.ts to turn log entries into Sentry breadcrumbs. */
export function setBreadcrumbHook(hook: (entry: LogEntry) => void) {
  breadcrumbHook = hook;
}

/** Download all buffered logs as a JSON file (debug panel button / export gesture). */
export function exportLogs(filename = `sightline-logs-${sessionId}.json`) {
  write('info', 'logs.export', { count: buffer.length });
  downloadJson(filename, {
    exportedAt: new Date().toISOString(),
    sessionId,
    version,
    logs: buffer,
  });
}

export function downloadJson(filename: string, payload: unknown) {
  if (typeof document === 'undefined') return;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Catch anything nobody else caught. Called once from main.tsx. */
export function installGlobalErrorHandlers() {
  if (typeof window === 'undefined') return;
  window.addEventListener('error', (e) =>
    log.error('app.error', { message: e.message, source: e.filename, line: e.lineno }),
  );
  window.addEventListener('unhandledrejection', (e) =>
    log.error('app.error', {
      message: String((e.reason as Error)?.message ?? e.reason),
      kind: 'unhandledrejection',
    }),
  );
}
