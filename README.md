# Sightline

A self-voicing, mobile-first web app that **describes scenes and reads text aloud** for blind and low-vision users. Point the phone, double-tap anywhere, listen.

HCI course project · Team of 3 · See **[docs/WORK_SPLIT.md](docs/WORK_SPLIT.md)** for who does what.

## Quick start

```bash
npm install
cp .env.example .env.local   # VITE_USE_MOCK_API=true is enough to start
npm run dev                  # http://localhost:5173
```

- **Tap anywhere** → the mock pipeline runs (capture → API → spoken text in captions).
- **`http://localhost:5173/?debug=1`** → on-screen log panel (`?debug=0` to hide).
- **`http://localhost:5173/dev.html`** → test bench with buttons for every track's functions.

Most of the app starts as **stubs that log instead of acting**. Each track replaces its stubs (see the `TODO (Track X)` comments).

## Scripts

| Command                                 | What it does                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| `npm run dev`                           | Frontend dev server (use with `VITE_USE_MOCK_API=true`)                                    |
| `npm run dev:phone`                     | Same, over HTTPS on your LAN so a phone can use the camera                                 |
| `npm run dev:full`                      | Frontend + `/api` functions locally via Vercel CLI (`npm i -g vercel`, `vercel link` once) |
| `npm test`                              | Unit tests (Vitest)                                                                        |
| `npm run typecheck` / `lint` / `format` | TypeScript, ESLint, Prettier                                                               |
| `npm run build`                         | Production build (also typechecks)                                                         |

## Project structure

```
shared/          Contracts used by BOTH frontend and backend (all three review changes)
  schemas.ts       API request/response (zod)
  events.ts        App actions, sound/haptic names, log event names
  config.ts        Timeouts, image size, limits
  mock.ts          Canned API responses for development
api/             Vercel serverless functions                        [Track B]
  describe.ts      POST /api/describe: validate → Gemini → JSON
  health.ts        GET /api/health: deployed version, key present?
  _lib/            gemini.ts, prompts.ts, log.ts (underscore = not a route)
src/
  App.tsx          Wires gestures → state → capture → API → speech     [Track A]
  input/           camera.ts, gestures.ts, modes.ts (state machine)    [Track A]
  settings/        settings.ts, SettingsScreen.tsx, onboarding.ts      [Track A]
  ai/              client.ts (fetch /api), format.ts (JSON → sentence)  [Track B]
  output/          speech.ts, cues.ts, haptics.ts, Captions.tsx        [Track C]
  lib/             logger.ts, DebugPanel.tsx, sentry.ts, ids.ts        [Track C]
  study/           studyLog.ts (user-study event logging)              [Track C]
  dev/             /dev.html test bench (everyone adds buttons)
study/           Study materials, prompt test harness, analysis      [Track C, B]
docs/            WORK_SPLIT.md · DECISIONS.md · CONTRIBUTING.md
```

## Deploying (once, by one person)

1. Push to GitHub → import the repo at vercel.com (framework: Vite; defaults are fine).
2. Vercel → Settings → Environment Variables: `GEMINI_API_KEY`, `GEMINI_MODEL`, `VITE_SENTRY_DSN` (optional). **Do not** set `VITE_USE_MOCK_API` there.
3. Check `https://<app>.vercel.app/api/health`.
4. Every PR then gets its own preview URL.

## Docs

- [Work split & milestones](docs/WORK_SPLIT.md)
- [Decisions log](docs/DECISIONS.md): what we decided and why
- [Contributing & debugging](docs/CONTRIBUTING.md)
