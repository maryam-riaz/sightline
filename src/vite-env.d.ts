/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_USE_MOCK_API?: string;
  readonly VITE_SENTRY_DSN?: string;
}
