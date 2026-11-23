# Contributing

## Git workflow

1. `git pull origin main`
2. Branch: `m1/describe-prompt`, `m2/read-chunking`, `m3/settings-screen` (`fix/...` for bugs)
3. Small commits with clear messages: `feat(speech): interrupt current utterance`
4. Before pushing: `npm run typecheck && npm run lint && npm test`
5. Open a PR → CI must pass → **the member who looks after the area reviews** (backend → M1, speech/sounds/logging → M2, camera/gestures/settings → M3; otherwise any teammate) → squash-merge
6. Vercel posts a **preview URL** on every PR. Open it on your phone before merging.

Rules:

- Never push directly to `main`.
- Merge at least once a day; don't sit on a branch for days.
- Changing anything in `shared/` = PR reviewed by **all three**.
- Never commit `.env.local` or API keys.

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
- **Real backend locally:** `npm run dev:full` (Vercel CLI; needs `vercel link` once and `.env.local`).
- **Any branch:** open the PR's Vercel preview URL.
- iPhone: no vibration (expected); speech starts only after the first tap (expected).
