import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { resolve } from 'node:path';

// `npm run dev:phone` runs with --mode phone: serves over HTTPS on your LAN so a
// phone on the same Wi-Fi can open the camera (browsers block the camera on plain HTTP).
//
// API_PROXY_TARGET (in .env.local) forwards /api/* to a deployed backend, e.g. the team's Vercel URL,
// so `npm run dev` / `dev:phone` can use the real Gemini backend without running `vercel dev`.
export default defineConfig(({ mode }) => {
  const apiTarget = loadEnv(mode, process.cwd(), '').API_PROXY_TARGET;
  return {
    plugins: [react(), ...(mode === 'phone' ? [basicSsl()] : [])],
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
