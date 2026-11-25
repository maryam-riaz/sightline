# Contributing

## Git workflow

1. `git pull origin main`
2. Branch: `m1/describe-prompt`, `m2/read-chunking`, `m3/settings-screen` (`fix/...` for bugs). HCI work uses the same pattern: `m2/heuristic-eval`, `m3/study-script`, `m1/analysis-script`.
3. Small commits with clear messages: `feat(speech): interrupt current utterance`
4. Before pushing: `npm run typecheck && npm run lint && npm test`
5. Open a PR → CI must pass → **the member who looks after the area reviews** (backend and image check → M1, speech/sounds/haptics/logging → M2, camera/gestures/settings → M3; otherwise any teammate) → squash-merge. `imageCheck.ts` belongs to M1 but sits in the capture path, so **M3 also reviews it**.
6. Vercel posts a **preview URL** on every PR. Open it on your phone before merging.

Rules:

- Never push directly to `main`.
- Merge at least once a day; don't sit on a branch for days.
- Changing anything in `shared/` or `src/App.tsx` = PR reviewed by **all three**, and add a row to **`DECISIONS.md` → ⚠️ Shared contract changes** so everyone sees it after pulling.
- Never commit `.env.local` or API keys.
- Never commit study data or participant details (`study/data/` stays out of Git).
- The gesture engine (`gestures.ts`) only **detects** gestures and dispatches the actions in `shared/events.ts`. Write the handler for your own actions in your own files, so nobody edits someone else's feature.
- Prompts and formatters are split per mode (`prompts.describe.ts` / `prompts.read.ts`, `format.describe.ts` / `format.read.ts`). M1 edits the describe files, M2 the read files.

## HCI documents

Everything in `docs/hci/` and `study/` goes through a PR and one reviewer, like code. Put the owner at the top of each file.

| Document                                                                         | Owner                     |
| -------------------------------------------------------------------------------- | ------------------------- |
| Own persona + task analysis (`docs/hci/`)                                        | each member, their own    |
| `heuristic-evaluation.md`, `design-rationale.md`                                 | M2 (everyone contributes) |
| `consent-form.md`, `session-script.md`, `counterbalancing.md`, object/label sets | M3                        |
| `study/analysis/`, analysis results                                              | M1                        |

## Logging rules

```ts
import { log } from '../lib/logger';
log.info('api.response', { requestId, clientMs }); // ✔ structured, named event
console.log('got response', res); // ✘ lint warning, not in exported logs
```

- Add new event names to `LogEventName` in `shared/events.ts`.
- `debug` = noisy detail, `info` = normal flow, `warn` = recovered problem, `error` = user-visible failure.
- Never log images/base64, keys, or full user text. Log lengths and counts instead.

## Debugging checklist ("it didn't say anything")

1. Open the app with `?debug=1`. The panel shows the last 30 events.
2. Find the `capture.start` → `api.request` → `api.response` → `speech.start` chain. Where does it stop?
3. Copy the `requestId` → search Vercel **Logs** for it → see `describe.start/done/error` and timings.
4. Check Sentry for a crash in the same minute (release = commit hash).
5. Export logs (debug panel → export, or three-finger long-press) and attach the JSON to the GitHub issue.
6. Check `app.start` in the logs: `secure: false` = not HTTPS (camera blocked); `speech: false` = browser lacks TTS.

## Testing on a phone

- **Same Wi-Fi, local code:** `npm run dev:phone` → open the `https://<your-ip>:5173` URL it prints on the phone → accept the certificate warning (self-signed).
- **Real backend from `dev` / `dev:phone` (easiest):** in `.env.local` set `VITE_USE_MOCK_API=false` and `API_PROXY_TARGET=https://sightline-steel-eight.vercel.app`, then restart the dev server. `/api/*` is forwarded to the deployed backend (whatever is on `main`). The first request after a pause can time out (Vercel cold start); try again.
- **Real backend locally:** `npm run dev:full` (Vercel CLI; needs `vercel link` once and `.env.local`).
- **Any branch:** open the PR's Vercel preview URL.
- iPhone: no vibration (expected); speech starts only after the first tap (expected).

## Windows tips

- Run `git config --global core.autocrlf true` once, so Windows line endings never show up as changes.
- Keep the project in a path **without `&`** (for example `C:\dev\sightline`). An `&` in the path breaks `npm run dev`.
- If PowerShell says scripts are disabled: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.
