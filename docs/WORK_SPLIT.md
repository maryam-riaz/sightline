# Sightline: Work Split

Three tracks that run **in parallel**, joined by shared contracts and merged at fixed milestones.

| Track                                 | Owner      | Area                                                                             | Main folders                                                                      |
| ------------------------------------- | ---------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **A: Interaction & Accessibility**    | _Member A_ | Gestures, camera, mode logic, settings, tutorial, app shell, PWA                 | `src/input/`, `src/settings/`, `src/App.tsx`, `src/styles.css`, `public/`         |
| **B: AI & Backend**                   | _Member B_ | Vercel function, Gemini, prompts, response → speech wording, prompt test harness | `api/`, `src/ai/`, `shared/schemas.ts`, `shared/mock.ts`, `study/prompt-harness/` |
| **C: Feedback, Logging & Evaluation** | _Member C_ | Speech, sound cues, haptics, captions, logger, Sentry, study materials, analysis | `src/output/`, `src/lib/`, `src/study/`, `study/`                                 |

> Fill in names above in the first PR.

---

## How parallel work stays unblocked

1. **Contracts first.** `shared/schemas.ts` (API request/response), `shared/events.ts` (actions, cue names, log events) and `shared/config.ts` (timeouts, image size) are the agreements between tracks. Changing one needs a PR **approved by all three**.
2. **Everything starts as a working stub.** Every function already exists with its final signature. Stubs log what they _would_ do. You replace the body; you never change how others call it.
3. **Mocks everywhere.**
   - Frontend: `VITE_USE_MOCK_API=true` → no network; `shared/mock.ts` answers.
   - Backend: no `GEMINI_API_KEY` (or `MOCK_AI=true`) → `/api/describe` returns the mock.
   - The camera stub returns a placeholder image.
4. **Test your part alone on `/dev.html`.** Buttons call each track's functions directly, with no gestures needed. Add buttons for anything new.
5. **Log everything** with `log.info('event.name', {...})` from `src/lib/logger.ts`. Open any page with `?debug=1` to see logs on screen (works on phones).

**Dependency map (who consumes whose interface):**

```
A (gestures/camera/App) ──calls──► B: describeImage(), formatResponse(), formatError()
A (App)                ──calls──► C: speak(), playCue(), vibrate(), <Captions>, logStudy()
C (speech/cues)        ──reads──► A: settings (speechRate, soundCues, haptics, captionSize)
everyone               ──uses───► C: log.*  (already implemented)
```

---

## Track A: Interaction & Accessibility

**Goal:** a blind user can do everything with whole-screen gestures, and nothing needs sight.

### By M1 (end of Day 3)

- [ ] `camera.ts`: real `getUserMedia` (rear camera), resize to 768 px, JPEG 0.7, base64 without prefix
- [ ] Camera errors (denied / not found) are logged **and spoken**
- [ ] `gestures.ts`: double-tap → `CAPTURE` (replace the single-tap stub)
- [ ] Works on a real Android phone via `npm run dev:phone`

### By M2 (end of Day 5)

- [ ] Full gesture map: swipe ←/→ mode, long-press repeat, two-finger tap detail, swipe ↓ stop, swipe ↑ settings, three-finger long-press export logs
- [ ] `singleTapMode` and `longPressMs` respected (motor-impairment support)
- [ ] `SettingsScreen.tsx`: gesture-driven, every change spoken, saved via `saveSettings()`
- [ ] Spoken first-launch tutorial (`onboarding.ts`) + "replay tutorial" in settings
- [ ] High-contrast theme toggle; PWA "Add to Home Screen" checked on Android
- [ ] Camera pauses when the tab is hidden (battery)

**Done when:** a blindfolded teammate can capture, switch modes, repeat, change detail and open settings without help.

---

## Track B: AI & Backend

**Goal:** fast, accurate, consistently worded descriptions, and graceful failures.

### By M1 (end of Day 3)

- [ ] Gemini key in Vercel env vars (+ `.env.local`), current Flash model chosen, free-tier limits noted in DECISIONS.md
- [ ] `api/_lib/gemini.ts`: real call with image + prompt, JSON output, validated with `ModelOutputSchema`
- [ ] Describe mode returns real results on the deployed URL
- [ ] `formatResponse()` wording reviewed with Track A

### By M2 (end of Day 5)

- [ ] Read mode prompt working on labels, signs, packaging
- [ ] 429/quota → `RATE_LIMITED`; bad JSON → `MODEL_ERROR`; client retry policy decided
- [ ] Prompt test harness: ~20 sample photos (dark, blurry, cluttered, text-heavy), results table per `PROMPT_VERSION` (`study/prompt-harness/`)
- [ ] Median response time measured and recorded (target < 3 s)
- [ ] Backup API key / fallback plan written down

**Done when:** 20/20 harness photos return schema-valid responses, and wording is consistent across short/detailed.

---

## Track C: Feedback, Logging & Evaluation

**Goal:** the app _feels_ responsive without sight, problems are debuggable, and the study produces clean data.

### By M1 (end of Day 3)

- [ ] `speech.ts`: real `speechSynthesis`, interrupt, rate, `unlockSpeech()` for iOS, sentence chunking
- [ ] `cues.ts`: capture / thinking loop / success / error via Web Audio (no files)
- [ ] Sentry project created, DSN in Vercel env vars, test error visible in Sentry
- [ ] Logger reviewed: no images or secrets logged anywhere

### By M2 (end of Day 5)

- [ ] All cues + `haptics.ts` patterns tuned (eyes-closed test)
- [ ] Captions size setting; captions match speech exactly
- [ ] Study operator flow on `/dev.html` (start session → tasks → export)
- [ ] Study materials in `study/`: consent form, session script, counterbalancing table, SUS sheet
- [ ] `study/analysis/`: script that reads exported JSON → task times, errors, SUS scores, charts

**Done when:** a pilot session produces a JSON file the analysis script turns into a results table.

---

## Milestones & merge points

| Milestone              | When         | Merged result                                                               | Check                                                      |
| ---------------------- | ------------ | --------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **M0: Foundation**     | End of Day 1 | This skeleton on GitHub + Vercel; everyone runs it locally; names filled in | Deployed URL works with the mock; `npm test` green         |
| **M1: End to end**     | End of Day 3 | Real camera → real Gemini → real speech on a phone                          | 10 captures in a row on Android with `?debug=1`, no errors |
| **M2: Feature freeze** | End of Day 5 | All features from M2 lists; pilot with 2 people                             | Only bug fixes after this point                            |
| **M3: Study**          | Day 6        | 6 blindfolded participants; logs + study JSON exported                      | All JSON files in `study/data/` (local, not committed)     |
| **M4: Delivery**       | Day 7        | Analysis, slides, backup demo video, viva prep                              | Each member can explain **every** part of the system       |

**At every milestone:** 20-minute walkthrough. Each member demos their track and explains how it connects to the others (this is viva prep).

---

## Daily rhythm

- 10-minute stand-up: done yesterday / doing today / blocked by.
- Small PRs, merged to `main` **at least once a day**. Long-lived branches are what make merges painful.
- See `CONTRIBUTING.md` for branch names, PR rules and the debugging checklist.

## Cut list (only if time remains after M2)

Auto-describe mode (capture every few seconds, speak on change) · spatial (left/right) audio cues · voice questions ("where's the door?") · Urdu · outdoor mode · on-device obstacle detection.
