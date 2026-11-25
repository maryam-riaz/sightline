# Sightline

A self-voicing, mobile-first web app that **describes scenes and reads text aloud** for blind and low-vision users. Point the phone, double-tap anywhere, listen.

HCI course project · Team of 3: **M1** Describe mode · **M2** Read mode · **M3** Accessibility & personalisation. See **[docs/WORK_SPLIT.md](docs/WORK_SPLIT.md)** for who does what and the step-by-step phases. Each member also leads one HCI area: **M1** user-study execution and analysis · **M2** heuristic evaluation and design rationale · **M3** user-study design and ethics.

## Quick start

Needs **Node.js 22.12+** (`node -v`). On Windows, if PowerShell says _running scripts is disabled_, run once:
`Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`
Keep the project in a folder path **without `&`** (e.g. `C:\dev\sightline`); an `&` in the path breaks `npm run dev` on Windows.

```bash
npm install
cp .env.example .env.local   # VITE_USE_MOCK_API=true is enough to start
npm run dev                  # http://localhost:5173
```

- **Double-tap anywhere** → the pipeline runs (camera → API → spoken text in captions). Swipe up for settings; see the gesture table in [DECISIONS.md](docs/DECISIONS.md#interaction).
- **`http://localhost:5173/?debug=1`** → on-screen log panel (`?debug=0` to hide).
- **`http://localhost:5173/dev.html`** → test bench with buttons for every track's functions.

Most of the app starts as **stubs that log instead of acting**. Each member replaces their stubs (search for `TODO (Member 1)`, `TODO (Member 2)` or `TODO (Member 3)`).

## Scripts

| Command                                 | What it does                                                                                                               |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                           | Frontend dev server (use with `VITE_USE_MOCK_API=true`)                                                                    |
| `npm run dev:phone`                     | Same, over HTTPS on your LAN so a phone can use the camera. Set `API_PROXY_TARGET` in `.env.local` to use the real backend |
| `npm run dev:full`                      | Frontend + `/api` functions locally via Vercel CLI (`npm i -g vercel`, `vercel link` once)                                 |
| `npm test`                              | Unit tests (Vitest)                                                                                                        |
| `npm run typecheck` / `lint` / `format` | TypeScript, ESLint, Prettier                                                                                               |
| `npm run build`                         | Production build (also typechecks)                                                                                         |

## Project structure

```
shared/          Contracts used by BOTH frontend and backend (all three review changes)
  schemas.ts       API request/response (zod)
  events.ts        App actions, sound/haptic names, log event names
  config.ts        Timeouts, image size, limits
  mock.ts          Canned API responses for development
api/             Vercel serverless functions                              [M1]
  describe.ts      POST /api/describe: validate → Gemini → JSON
  health.ts        GET /api/health: deployed version, key present?
  _lib/            gemini.ts [M1], prompts.describe.ts [M1], prompts.read.ts [M2], log.ts
src/
  App.tsx          Wires gestures → state → capture → API → speech       [all]
  input/           camera.ts, gestureRecognizer.ts, gestures.ts [M3] · modes.ts [M2]
  ai/              client.ts [M1] · format.describe.ts [M1] · format.read.ts [M2] · imageCheck.ts [M1]
  output/          speech.ts, cues.ts, haptics.ts [M2] · Captions.tsx [M3]
  settings/        settings.ts, settingsMenu.ts, useSettingsMenu.ts,
                   SettingsScreen.tsx, onboarding.ts                     [M3]
  lib/             logger.ts, DebugPanel.tsx, sentry.ts, ids.ts          [M2]
  study/           studyLog.ts (user-study event logging)                [M3]
  dev/             /dev.html test bench (everyone adds buttons)
study/           Study materials [M3] · analysis, prompt-harness [M1]
docs/            WORK_SPLIT.md · DECISIONS.md · CONTRIBUTING.md · VIVA_PREP.md
  hci/             personas + task analyses [each member, own] · heuristic evaluation, design rationale [M2]
```

## Deploying (once, by one person)

1. Push to GitHub → import the repo at vercel.com (framework: Vite; defaults are fine).
2. Vercel → Settings → Environment Variables: `GEMINI_API_KEY`, `GEMINI_MODEL`, `VITE_SENTRY_DSN` (optional). **Do not** set `VITE_USE_MOCK_API` there.
3. Check `https://<app>.vercel.app/api/health`.
4. Every PR then gets its own preview URL.

## Docs

- [Work split & milestones](docs/WORK_SPLIT.md)
- [Decisions log](docs/DECISIONS.md): what we decided and why. **Check "⚠️ Shared contract changes" after every pull.**
- [Contributing & debugging](docs/CONTRIBUTING.md)
- [Viva prep](docs/VIVA_PREP.md)
- HCI work: [personas](docs/hci/personas.md) · [task analysis](docs/hci/task-analysis.md) · [design rationale](docs/hci/design-rationale.md) · [heuristic evaluation](docs/hci/heuristic-evaluation.md)
