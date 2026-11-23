# Sightline: Work Split

**Approach:** build the shared core loop **together** (pair programming), then each member owns **one complete feature** from gesture to AI to speech. Each member also looks after one core piece and one project-wide area, so nothing shared goes unowned.

> Fill in names in the first PR: Member 1 = ______ · Member 2 = ______ · Member 3 = ______

---

## 1. Who owns what

|                                | **Member 1: Describe mode**                                                                                                                  | **Member 2: Read mode**                                                                                               | **Member 3: Accessibility & personalisation**                                                                              |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Feature, end to end**        | Double-tap capture, two-finger tap for detail, describe prompt, clock directions, short vs detailed wording, capture/thinking/success sounds | Swipe to switch mode, swipe down to stop, read prompt, long text in chunks, "no text found", mode-change/error sounds | Spoken settings menu, single-tap mode, long-press timing, speech rate, captions, high contrast, vibration, spoken tutorial |
| **Extra AI/vision task**       | Prompt test set of 20 photos, response-time measurements                                                                                     | "I think…" wording for low confidence                                                                                 | Image check on the phone (too dark / blurry → instant advice)                                                              |
| **Core piece they look after** | Gemini backend (`api/`)                                                                                                                      | Speech + sound engine (`src/output/speech.ts`, `cues.ts`)                                                             | Camera (`src/input/camera.ts`) + gesture engine                                                                            |
| **Project-wide area**          | Deployment, API key, Vercel                                                                                                                  | Logging, error handling, Sentry                                                                                       | Study coordination and analysis                                                                                            |
| **CV line**                    | "Built the AI scene-description pipeline"                                                                                                    | "Built the OCR reading mode and the audio and error-handling system"                                                  | "Built accessibility personalisation and on-device image checks"                                                           |

### Files by owner

| Member 1                                | Member 2                                     | Member 3                                                  | Shared (all review)   |
| --------------------------------------- | -------------------------------------------- | --------------------------------------------------------- | --------------------- |
| `api/describe.ts`, `api/_lib/gemini.ts` | `src/output/speech.ts`, `cues.ts`            | `src/input/camera.ts`, `gestures.ts` (engine)             | `shared/*`            |
| `api/_lib/prompts.ts` (describe)        | `api/_lib/prompts.ts` (read)                 | `src/ai/imageCheck.ts`                                    | `src/App.tsx`         |
| `src/ai/client.ts`                      | `src/ai/format.ts` (read, "I think", errors) | `src/settings/*` (settings, screen, tutorial)             | `src/dev/DevPage.tsx` |
| `src/ai/format.ts` (describe)           | `src/input/modes.ts`                         | `src/output/haptics.ts`, `Captions.tsx`, `src/styles.css` |                       |
| `study/prompt-harness/`                 | `src/lib/*` (logger, Sentry, debug panel)    | `src/study/*`, `study/*`                                  |                       |

Search the code for `TODO (Member N)` with your number to find your tasks.

---

## 2. Working rules

- **Small PRs, merged at least once a day.** One reviewer per PR.
- **The member who looks after a core piece reviews any change to it** (Member 1: backend, Member 2: speech/sounds/logging, Member 3: camera/gestures).
- **`shared/` and `App.tsx` changes need all three to approve.**
- **Test alone first:** `/dev.html` (buttons for every function) and `?debug=1` (logs on screen, works on phones).
- **Log with `log.*`**, never `console.log`. Never log images, keys or user text.
- **Daily 10-minute standup:** done / doing / blocked.

---

## 3. Milestones

| Milestone              | End of | Result                                                                    | Check                                              |
| ---------------------- | ------ | ------------------------------------------------------------------------- | -------------------------------------------------- |
| **M0: Setup**          | Day 0  | Everyone runs the app; Vercel, Sentry, GitHub ready                       | Deployed URL works with mocks; CI green            |
| **M1: Core loop**      | Day 2  | Real camera → real Gemini → real speech on a phone                        | 10 captures in a row, no errors in `?debug=1`      |
| **M2: Feature freeze** | Day 5  | All three features done; heuristic evaluation merged; pilot with 2 people | Bug fixes only after this                          |
| **M3: Study**          | Day 6  | 6 sessions done, data exported                                            | 6 JSON files in `study/data/` (not committed)      |
| **M4: Delivery**       | Day 7  | Analysis, slides, backup demo video, practice viva                        | Everyone answers questions on a teammate's feature |

---

## 4. Phases, step by step

### Phase 0: Setup (Day 0, each on their own)

**All three**

1. Install **Node 22.12+** (`node -v`). Windows, if `npm` is blocked: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.
2. Clone → `npm install` → `copy .env.example .env.local` → `npm run dev` → open `http://localhost:5173/?debug=1`, tap, watch the logs.
3. Open `/dev.html`, click every button once.
4. Read `README.md`, this file, `DECISIONS.md`, `CONTRIBUTING.md` and the `shared/` folder.
5. Learn: React "Quick Start" (react.dev), "TypeScript for JavaScript Programmers" (typescriptlang.org), Git branches + PRs.

| Member 1                                                                               | Member 2                                                           | Member 3                                                    |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------- |
| Import the repo into Vercel; add `GEMINI_API_KEY`, `GEMINI_MODEL`; check `/api/health` | Create the Sentry project; add `VITE_SENTRY_DSN` to Vercel         | Create the GitHub repo, protect `main` (PR + 1 review + CI) |
| Choose the Gemini Flash model; note free-tier limits in `DECISIONS.md`                 | Read `src/lib/logger.ts` and `CONTRIBUTING.md` debugging checklist | Fill in team names in this file (first PR)                  |

---

### Phase 1: Core loop by pair programming (Days 1–2, together)

One person types, the other two review and suggest; swap at each session. Everyone ends up understanding the whole pipeline.

| Session                        | Typing       | Reviewing    | Done when                                                                                   |
| ------------------------------ | ------------ | ------------ | ------------------------------------------------------------------------------------------- |
| 1. Camera capture + resize     | **Member 3** | Members 1, 2 | `/dev.html` → _capture frame_ returns a real ~768 px JPEG on a phone                        |
| 2. Gemini call + JSON response | **Member 1** | Members 2, 3 | `/dev.html` → _describe / short_ returns a real description on the deployed URL             |
| 3. Speech + basic sounds       | **Member 2** | Members 1, 3 | Double-tap on a phone → photo → Gemini → spoken answer with capture/thinking/success sounds |

**Steps inside the sessions**

1. **Camera (Member 3 types):** `getUserMedia({ video: { facingMode: 'environment' } })` → canvas resize to 768 px → JPEG 0.7 → base64 without prefix. Camera errors are logged **and spoken**. Test with `npm run dev:phone`.
2. **Gemini (Member 1 types):** fill `callGemini()` in `api/_lib/gemini.ts` (image + `buildPrompt`, JSON output, validate with `ModelOutputSchema`, return `modelMs`). Map quota → `RATE_LIMITED`, bad JSON → `MODEL_ERROR`. Test with `npm run dev:full` or a Vercel preview URL.
3. **Speech (Member 2 types):** `speak()` with `speechSynthesis`, interrupt by default, rate from settings, sentence chunking, `unlockSpeech()` for iOS. Basic Web Audio cues: capture, thinking loop, success, error.
4. **Double-tap → CAPTURE** in `gestures.ts` (replace the single-tap stub).
5. **M1 check, together:** 10 captures in a row on a real Android phone with `?debug=1`, no errors. Trace one `requestId` from the debug panel into Vercel logs.

---

### Phase 2: Features (Days 3–5, each separately)

#### Member 1: Describe mode

1. Tune the **describe prompt**: clock directions relative to the camera, distances, max 3 objects (short) / 6 (detailed), skip trivia.
2. Collect **20 test photos** (dark, blurry, cluttered desk, door, corridor, labels, signs; no faces) in `study/prompt-harness/photos/`.
3. Run every photo through `/api/describe`; record results per `PROMPT_VERSION` in the harness table; measure **median response time** (target < 3 s).
4. Refine **describe wording** in `format.ts` (short ≈ one breath); add test cases to `format.test.ts`.
5. **Two-finger tap → toggle short/detailed**, spoken ("Detailed descriptions").
6. Tune your cues with Member 2: **capture, thinking, success**.
7. Day 4: write the **persona** (fully blind adult) and **task analysis** (describe a scene) in `docs/hci/`.

**Done when:** 20/20 harness photos return valid responses, directions make sense, median < 3 s.

#### Member 2: Read mode

1. Write and tune the **read prompt**: text in reading order, never guess unreadable text, `no_text_found` when empty.
2. **Swipe left/right → switch mode**, mode name spoken + mode-change sound; **swipe down → stop speaking**.
3. **Long text:** split into sentences, speak in chunks, interrupt cleanly on a new tap.
4. **"I think…" wording** for low confidence, in `format.ts`; add tests.
5. **Error handling:** 1 retry on network/5xx, a spoken message for every `ErrorCode`, "taking longer than usual" after 6 s.
6. **Reliability:** verify a test error reaches Sentry; check no images/keys in logs; error/mode-change cues tuned.
7. Day 4: write the **persona** (low-vision older adult reading labels) and **task analysis** (read a product label) in `docs/hci/`.

**Done when:** labels, packaging and signs are read correctly, and every failure produces a helpful spoken message.

#### Member 3: Accessibility & personalisation

1. **Gesture engine:** full map with `@use-gesture/react`; generous thresholds; log every gesture (`log.debug('gesture', …)`).
2. **Settings screen** (swipe up): gesture-driven and spoken: speech rate, default detail, single-tap mode, long-press time, captions + size, high contrast, sound cues, haptics, replay tutorial. Saved with `saveSettings()`.
3. **Single-tap mode** and **long-press → repeat last** working from settings.
4. **Vibration patterns** (`haptics.ts`) recognisable by feel; **captions** large, high-contrast, always matching speech.
5. **Spoken tutorial** on first launch: the user tries each gesture once.
6. **Image check on the phone** (`imageCheck.ts`): brightness + blur on a small canvas → instant advice for bad photos, no upload. Pick thresholds using Member 1's harness photos; unit-test the maths.
7. **Study prep:** finish `study/consent-form.md`, `study/session-script.md`, prepare object/label sets A and B; start the analysis script with test data.
8. Day 4: write the **persona** (user with motor impairment / hard of hearing) and **task analysis** (change a setting) in `docs/hci/`.

**Done when:** every setting works and is spoken, the tutorial teaches all gestures, and dark/blurry photos are caught before upload.

---

### Phase 3: Quality and pilot (Day 5, together)

1. **Morning: heuristic evaluation.** Each member evaluates the **whole app on their own** (45 min, partly blindfolded) against Nielsen's 10 heuristics → `docs/hci/heuristic-evaluation.md`. Merge, rate severity, fix the top issues.
2. **Swap testing:** each member tests **someone else's feature blindfolded** (1 → 2's, 2 → 3's, 3 → 1's) and files issues.
3. **Afternoon: pilot** with 2 people using the real session script. Fix what breaks.
4. **Feature freeze.** Only bug fixes after this.

### Phase 4: User study (Day 6, together)

1. Each member runs **2 of the 6 sessions**, following `study/session-script.md` and `study/counterbalancing.md`.
2. **Member 3** collects the exported JSON files into `study/data/` (never committed).
3. **Member 2** watches Vercel logs and Sentry during sessions.
4. **Member 1** keeps a backup API key ready in case of rate limits.

### Phase 5: Delivery (Day 7, together)

1. **Member 3** runs the analysis: task time and success by condition, SUS scores, charts.
2. Each member analyses **their own feature**:
   - Member 1: describe tasks, response times
   - Member 2: read tasks, errors and recoveries
   - Member 3: settings used, gesture errors, comments on sounds/vibration/captions
3. Each member makes slides for their feature; present architecture and results together.
4. Record a **backup demo video** (in case the network fails during the live demo).
5. Each member writes Q&A for their feature in `docs/VIVA_PREP.md`.
6. **Practice viva:** each member answers questions on someone else's feature (1 → 3's, 2 → 1's, 3 → 2's).

---

## 5. Cut list (only if time remains after M2)

Auto-describe mode (speak when the scene changes) · spatial left/right audio · voice questions ("where's the door?") · Urdu · outdoor mode · on-device obstacle detection.
