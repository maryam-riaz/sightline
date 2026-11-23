# Sightline

A self-voicing, mobile-first web app that **describes scenes and reads text aloud** for blind and low-vision users. Point the phone, double-tap anywhere, listen.

HCI course project · Team of 3 · See **[docs/WORK_SPLIT.md](docs/WORK_SPLIT.md)** for who does what and the step-by-step plan.

## Quick start

Needs **Node.js 22.12+** (`node -v`). On Windows, if PowerShell says _running scripts is disabled_, run once:
`Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`

```bash
npm install
cp .env.example .env.local   # VITE_USE_MOCK_API=true is enough to start
npm run dev                  # http://localhost:5173
```

- **Tap anywhere** → the mock pipeline runs (capture → API → spoken text in captions).
- **`http://localhost:5173/?debug=1`** → on-screen log panel (`?debug=0` to hide).
- **`http://localhost:5173/dev.html`** → test bench with buttons for every track's functions.

Most of the app starts as **stubs that log instead of acting**. Each member replaces their stubs (search for `TODO (Member 1)`, `TODO (Member 2)` or `TODO (Member 3)`).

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
api/             Vercel serverless functions                        [Member 2]
  describe.ts      POST /api/describe: validate → Gemini → JSON
  health.ts        GET /api/health: deployed version, key present?
  _lib/            gemini.ts, prompts.ts, log.ts (underscore = not a route)
src/
  App.tsx          Wires gestures → state → capture → API → speech     [Member 1]
  input/           camera.ts, gestures.ts, modes.ts (state machine)    [Member 1]
  settings/        settings.ts, SettingsScreen.tsx [M3], onboarding.ts [M1]
  ai/              client.ts, format.ts, imageCheck.ts                 [Member 2]
  output/          speech.ts, cues.ts, haptics.ts, Captions.tsx        [Member 3]
  lib/             logger.ts, DebugPanel.tsx, sentry.ts, ids.ts        [Member 2]
  study/           studyLog.ts (user-study event logging)              [Member 1]
  dev/             /dev.html test bench (everyone adds buttons)
study/           Study materials [M1], prompt harness [M2], analysis [all]
docs/            WORK_SPLIT.md · DECISIONS.md · CONTRIBUTING.md · VIVA_PREP.md
  hci/             personas, task analysis, heuristic evaluation, design rationale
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
- [Viva prep](docs/VIVA_PREP.md)
- HCI work: [personas](docs/hci/personas.md) · [task analysis](docs/hci/task-analysis.md) · [design rationale](docs/hci/design-rationale.md) · [heuristic evaluation](docs/hci/heuristic-evaluation.md)
