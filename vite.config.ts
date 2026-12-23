import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { resolve } from 'node:path';
import { localApi } from './vite.local-api';

// `npm run dev:phone` runs with --mode phone: serves over HTTPS on your LAN so a
// phone on the same Wi-Fi can open the camera (browsers block the camera on plain HTTP).
//
// API_PROXY_TARGET (in .env.local) forwards /api/* to a deployed backend, e.g. the team's Vercel URL,
// so `npm run dev` / `dev:phone` can use the real Gemini backend without running `vercel dev`.
//
// With GEMINI_API_KEY in .env.local, the dev server runs this branch's own /api instead (vite.local-api.ts).
const shellEnv = { ...process.env };
export default defineConfig(({ mode, command }) => {
  // loadEnv prefers process.env, which localApi fills in. After an edit to .env.local the server restarts
  // in the same process, so put back the original values or the old key would win.
  for (const name of ['GEMINI_API_KEY', 'GEMINI_MODEL', 'MOCK_AI']) {
    if (shellEnv[name] === undefined) delete process.env[name];
    else process.env[name] = shellEnv[name];
  }
  const env = loadEnv(mode, process.cwd(), '');
  const local = command === 'serve' && Boolean(env.GEMINI_API_KEY);
  const apiTarget = local ? undefined : env.API_PROXY_TARGET;
  return {
    plugins: [
      react(),
      ...(mode === 'phone' ? [basicSsl()] : []),
      ...(local ? [localApi(env)] : []),
    ],
    server: apiTarget
      ? { proxy: { '/api': { target: apiTarget, changeOrigin: true, secure: true } } }
      : undefined,
    define: {
      __APP_VERSION__: JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'dev'),
    },
    build: {
      sourcemap: true, // readable stack traces in Sentry
      rollupOptions: {
        input: {
          main: resolve(import.meta.dirname, 'index.html'),
          dev: resolve(import.meta.dirname, 'dev.html'),
        },
      },
    },
  };
});
