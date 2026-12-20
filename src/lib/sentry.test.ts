import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/react', () => ({
  init: vi.fn(),
  captureException: vi.fn(() => 'event-1'),
  captureMessage: vi.fn(),
  addBreadcrumb: vi.fn(),
  flush: vi.fn(() => Promise.resolve(true)),
}));

/** Fresh copies of sentry.ts, the logger and the mocked Sentry SDK for each test. */
async function load() {
  const sentry = await import('./sentry');
  const { log } = await import('./logger');
  const sdk = await import('@sentry/react');
  return { ...sentry, log, sdk };
}

describe('Sentry', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('without a DSN: never starts, the test error sends nothing, log errors stay local', async () => {
    vi.stubEnv('VITE_SENTRY_DSN', '');
    const { initSentry, sentryEnabled, sendTestError, log, sdk } = await load();

    initSentry();
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sentryEnabled()).toBe(false);

    await expect(sendTestError()).resolves.toEqual({
      sent: false,
      reason: 'VITE_SENTRY_DSN is not set',
    });
    expect(sdk.captureException).not.toHaveBeenCalled();
    expect(sdk.flush).not.toHaveBeenCalled();

    log.error('app.error', { code: 'INTERNAL', message: 'test' });
    expect(sdk.captureMessage).not.toHaveBeenCalled();
    expect(sdk.addBreadcrumb).not.toHaveBeenCalled();
  });

  it('with a DSN: starts once and sends one test error', async () => {
    vi.stubEnv('VITE_SENTRY_DSN', 'https://public@example.ingest.sentry.io/1');
    vi.stubGlobal('__APP_VERSION__', 'test');
    const { initSentry, sentryEnabled, sendTestError, sdk } = await load();

    initSentry();
    initSentry();
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: 'https://public@example.ingest.sentry.io/1',
        release: 'test',
      }),
    );
    expect(sentryEnabled()).toBe(true);

    await expect(sendTestError()).resolves.toEqual({
      sent: true,
      eventId: 'event-1',
      delivered: true,
    });
    expect(sdk.captureException).toHaveBeenCalledTimes(1);
    expect(sdk.init).toHaveBeenCalledTimes(1);
  });

  it('with a DSN: log errors become Sentry reports, other log entries breadcrumbs', async () => {
    vi.stubEnv('VITE_SENTRY_DSN', 'https://public@example.ingest.sentry.io/1');
    vi.stubGlobal('__APP_VERSION__', 'test');
    const { initSentry, log, sdk } = await load();

    initSentry();
    log.info('capture.start', { requestId: 'r1' });
    log.error('app.error', { requestId: 'r1', code: 'NETWORK', message: 'offline' });

    expect(sdk.addBreadcrumb).toHaveBeenCalledTimes(2);
    expect(sdk.captureMessage).toHaveBeenCalledTimes(1);
    expect(sdk.captureMessage).toHaveBeenCalledWith('app.error: offline', 'error');
  });
});
