# Sightline: Work Split

**Approach:** build the shared core loop **together** (pair programming), then each member owns **one complete feature** from gesture to AI to speech, **one core piece**, and **one HCI responsibility**. Nobody is code-only: every member also writes a persona and a task analysis, evaluates the whole app, runs study sessions, and leads one part of the HCI work.

> **Member 1** = Rudaina Aamir "Daina" (`rudaina6`) · **Member 2** = Aiman Ahmad (`aiman-ahmad9`) · **Member 3** = Maryam Riaz (`Maryam-Riaz`)

## Status (updated 2026-12-05)

| Area                 | Done                                                                                    | Next                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **M1 Describe** | [PR #8](https://github.com/maryam-riaz/sightline/pull/8) merged the Gemini backend, Describe v0.2, response wording, image check, and photo harness. Verified camera recovery and both live Describe captions on a phone. Built and tested the study analysis with synthetic sessions. | Verify the pilot deployment and real exports. Tune cues with Member 2 once audio is available. |
| **M2 Read** | Live Read captions verified on a phone during Member 1's smoke test. Since 2026-12-12: real speech, sound cues and haptics; Read prompt `read-v0.5` with Short and Detailed in Read mode and "I think it says" wording. The last Read harness run (2026-12-20) gave valid replies for all 12 photos in both lengths (`DECISIONS.md` → Read mode). Speech, cues and vibration heard and felt on an Android phone. One automatic retry on network/5xx; Sentry test button (safe without a DSN). | Check the v0.5 Read text by hand. Send a Sentry test error once there is a DSN. Cue tuning with Member 1. |
| **M3 Accessibility** | Camera, gestures, settings, tutorial, and study logging are on `main`. The tutorial was checked on a phone using captions. The study kit merged in [PR #9](https://github.com/maryam-riaz/sightline/pull/9). | Lead the pilot and verify the participant protocol and exports with Member 1. |
| **Repo**             | CI, PR template, shared-changes log in `DECISIONS.md`                                   | Protect `main` (PR + 1 review + CI)                                                                         |

---

## 1. Who owns what

|                                | **Member 1: Describe mode**                                                                                               | **Member 2: Read mode**                                                                                                                     | **Member 3: Accessibility & personalisation**                                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Feature, end to end**        | Double-tap capture handler, two-finger tap (short/detailed), describe prompt, clock directions, short vs detailed wording | Swipe left/right mode handlers, swipe down to stop, read prompt, long text in chunks, "no text found", spoken error messages                | Spoken settings menu, single-tap mode, long-press repeat and timing, speech rate, captions, high contrast, spoken tutorial                            |
| **Extra technical task**       | Prompt test set of 20 photos + response-time measurements; **on-device image check** (too dark / blurry → instant advice) | Haptic patterns matched to the sound cues; "I think…" wording for low confidence; capture/thinking/success/error/mode-change cues (with M1) | Camera capture + resize (spoken camera errors); gesture engine thresholds tuned from pilot results                                                    |
| **Core piece they look after** | Gemini backend (`api/`)                                                                                                   | Speech + sound engine (`src/output/speech.ts`, `cues.ts`)                                                                                   | Camera (`src/input/camera.ts`) + gesture engine (detects gestures only)                                                                               |
| **Engineering project-wide**   | Deployment, API key, Vercel                                                                                               | Logging, error handling, Sentry                                                                                                             | GitHub repo hygiene: protected `main`, CI green, PR template                                                                                          |
| **HCI lead area**              | **User study execution and analysis:** data collection, analysis script, task time/success, SUS, charts, results section  | **Heuristic evaluation and design rationale:** merge the 3 evaluations, severity ratings, fix list; compile the design-rationale document   | **User study design and ethics:** protocol, consent form, session script, counterbalancing, object/label sets, SUS + interview questions, recruitment |
| **Own HCI documents (each)**   | Persona: fully blind adult · Task analysis: describe a scene                                                              | Persona: low-vision older adult · Task analysis: read a product label                                                                       | Persona: motor impairment / hard of hearing · Task analysis: change a setting                                                                         |
| **CV line**                    | "Built the AI scene-description pipeline and analysed the user study (task time, SUS)"                                    | "Built the OCR reading mode and audio/haptic feedback system; led the heuristic evaluation"                                                 | "Built the gesture engine and accessibility personalisation; designed the user study"                                                                 |

### Balance check (rough days of effort, 7-day plan)

| Member | Feature + core code | HCI lead work           | Individual HCI items (persona, task analysis, own-feature analysis, 2 study sessions, viva Q&A) |
| ------ | ------------------- | ----------------------- | ----------------------------------------------------------------------------------------------- |
| M1     | ~7                  | ~2.5                    | same for all three                                                                              |
| M2     | ~7                  | ~2                      | same for all three                                                                              |
| M3     | ~7                  | ~1.5 + study log events | same for all three                                                                              |

### Files by owner

| Member 1                                   | Member 2                                                           | Member 3                                                                               | Shared (all review)   |
| ------------------------------------------ | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | --------------------- |
| `api/describe.ts`, `api/_lib/gemini.ts`    | `src/output/speech.ts`, `cues.ts`, `haptics.ts`                    | `src/input/camera.ts`, `gestures.ts` (engine)                                          | `shared/*`            |
| `api/_lib/prompts.describe.ts` (see note)  | `api/_lib/prompts.read.ts` (see note)                              | `src/settings/*` (settings, screen, tutorial)                                          | `src/App.tsx`         |
| `src/ai/client.ts`                         | `src/ai/format.read.ts` (read, "I think", errors) (see note)       | `src/output/Captions.tsx`, `src/styles.css`                                            | `src/dev/DevPage.tsx` |
| `src/ai/format.describe.ts` (see note)     | `src/input/modes.ts`                                               | `src/study/*` (study event logging)                                                    |                       |
| `src/ai/imageCheck.ts`                     | `src/lib/*` (logger, Sentry, debug panel)                          | `study/consent-form.md`, `session-script.md`, `counterbalancing.md`, object/label sets |                       |
| `study/prompt-harness/`, `study/analysis/` | `docs/hci/heuristic-evaluation.md`, `docs/hci/design-rationale.md` | `docs/hci/` own persona + task analysis (all members do this)                          |                       |

**Done (first PR):** `prompts.ts` and `format.ts` are split into per-mode files (`prompts.describe.ts` / `prompts.read.ts`, `format.describe.ts` / `format.read.ts`) so M1 and M2 never edit the same file. `prompts.ts` and `format.ts` are now thin routers (same exports, so imports elsewhere did not change); shared text lives in `prompts.common.ts` / `format.common.ts`, which M1 and M2 both review.

Search the code for `TODO (Member N)` with your number to find your tasks. The `imageCheck.ts` TODOs now belong to Member 1 and the `haptics.ts` TODOs to Member 2.

---

## 2. Working rules

- **Small PRs, merged at least once a day.** One reviewer per PR.
- **The member who looks after a core piece reviews any change to it** (Member 1: backend, Member 2: speech/sounds/logging, Member 3: camera/gestures). `imageCheck.ts` is reviewed by Member 3 because it sits in the capture path.
- **`shared/` and `App.tsx` changes need all three to approve.**
- **The gesture engine only detects gestures** and dispatches the actions defined in `shared/events.ts`. Each member writes the handler for their own actions (M1: capture, toggle detail · M2: next/previous mode, stop · M3: repeat last, settings), so nobody edits `gestures.ts` for someone else's feature.
- **Test alone first:** `/dev.html` (buttons for every function) and `?debug=1` (logs on screen, works on phones).
- **Log with `log.*`**, never `console.log`. Never log images, keys or user text.
- **Daily 10-minute standup:** done / doing / blocked.
- **HCI documents are reviewed like code:** each HCI doc change goes through a PR and one reviewer.

---

## 3. Milestones

| Milestone              | End of | Result                                                                                                       | Check                                              |
| ---------------------- | ------ | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| **M0: Setup**          | Day 0  | Everyone runs the app; Vercel, Sentry, GitHub ready                                                          | Deployed URL works with mocks; CI green            |
| **M1: Core loop**      | Day 2  | Real camera → real Gemini → real speech on a phone                                                           | 10 captures in a row, no errors in `?debug=1`      |
| **M2: Feature freeze** | Day 5  | All three features done; personas and task analyses merged; heuristic evaluation merged; pilot with 2 people | Bug fixes only after this                          |
| **M3: Study**          | Day 6  | 6 sessions done, data exported                                                                               | 6 JSON files in `study/data/` (not committed)      |
| **M4: Delivery**       | Day 7  | Analysis, design rationale, slides, backup demo video, practice viva                                         | Everyone answers questions on a teammate's feature |

---

## 4. Phases, step by step

### Phase 0: Setup (Day 0, each on their own)

**All three**

1. Install **Node 22.12+** (`node -v`). Windows, if `npm` is blocked: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`. Keep the project in a folder path **without `&`** (it breaks `npm run dev` on Windows).
2. Clone → `npm install` → `copy .env.example .env.local` → `npm run dev` → open `http://localhost:5173/?debug=1`, tap, watch the logs.
3. Open `/dev.html`, click every button once.
4. Read `README.md`, this file, `DECISIONS.md`, `CONTRIBUTING.md` and the `shared/` folder.
5. Learn: React "Quick Start" (react.dev), "TypeScript for JavaScript Programmers" (typescriptlang.org), Git branches + PRs.

| Member 1                                                                               | Member 2                                                           | Member 3                                                                               |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| ✅ Import the repo into Vercel; add `GEMINI_API_KEY`, `GEMINI_MODEL`; check `/api/health` | Create the Sentry project; add `VITE_SENTRY_DSN` to Vercel         | Protect `main` (PR + 1 review + CI); add collaborators                                 |
| Choose the Gemini Flash model; note free-tier limits in `DECISIONS.md`                 | Read `src/lib/logger.ts` and `CONTRIBUTING.md` debugging checklist | ✅ Fill in team names in this file (first PR); split `prompts.ts`/`format.ts` per mode |

---

### Phase 1: Core loop by pair programming (Days 1–2, together)

One person types, the other two review and suggest; swap at each session. Everyone ends up understanding the whole pipeline.

| Session                        | Typing       | Reviewing    | Done when                                                                                   |
| ------------------------------ | ------------ | ------------ | ------------------------------------------------------------------------------------------- |
| 1. ✅ Camera capture + resize  | **Member 3** | Members 1, 2 | `/dev.html` → _capture frame_ returns a real ~768 px JPEG on a phone                        |
| 2. ✅ Gemini call + JSON response | **Member 1** | Members 2, 3 | `/dev.html` → _describe / short_ returns a real description on the deployed URL             |
| 3. ✅ Speech + basic sounds    | **Member 2** | Members 1, 3 | Double-tap on a phone → photo → Gemini → spoken answer with capture/thinking/success sounds |

**Steps inside the sessions**

1. ✅ **Camera (Member 3).** `getUserMedia({ video: { facingMode: 'environment' } })` → canvas resize with a 768 px cap on the longer side → JPEG 0.7 → base64 without prefix. Camera errors are logged and shown in captions. Test with `npm run dev:phone`.
2. ✅ **Gemini (Member 1):** `callGemini()` sends the photo and versioned prompt, validates the structured result, and returns `modelMs`. A real phone returned a live short Describe result in 2.93 s with `mock: false`.
3. ✅ **Speech (Member 2 types):** `speak()` with `speechSynthesis`, interrupt by default, rate from settings, sentence chunking, `unlockSpeech()` for iOS. Basic Web Audio cues: capture, thinking loop, success, error. Built with unit tests and `/dev.html` buttons. Speech, cues and vibration heard and felt on an Android phone.
4. ✅ **Double-tap → CAPTURE** detected in `gestures.ts` (replace the single-tap stub); Member 1 writes the capture handler.
5. **M1 check, together:** Phone smoke checks passed for the tutorial, dark-frame rejection and recovery, and live short Describe, detailed Describe, and Read captions. For the full check, verify the intended deployment and prompt version, do 10 captures in a row with `?debug=1`, trace one `requestId` in Vercel logs, and check audio once it is implemented.

---

### Phase 2: Features and HCI work (Days 3–5, each separately)

#### Member 1: Describe mode + study analysis

1. ✅ Tune the **describe prompt**: clock directions relative to the camera, distances, max 3 objects (short) / 6 (detailed), skip trivia.
2. ✅ Collect **20 test photos** (dark, blurry, cluttered desk, door, corridor, labels, signs; no faces) in `study/prompt-harness/photos/`.
3. ✅ Run every photo through `/api/describe`; record results per `PROMPT_VERSION` in the harness table; measure **median response time** (target < 3 s).
4. ✅ Refine **describe wording** in `format.describe.ts` (short ≈ one breath); add test cases to `format.test.ts`.
5. ✅ **Capture handler and two-finger tap → toggle short/detailed.** Both detail levels were verified through live captions. The spoken confirmation is part of the audio check.
6. ✅ **Image check on the phone** (`imageCheck.ts`). Brightness and blur are checked before upload. A covered lens showed the too-dark caption and made no API request. Capture recovered after uncovering the lens. Blur thresholds are provisional.
7. Tune your cues with Member 2: **capture, thinking, success**.
8. ✅ **HCI.** Completed the [Member 1 persona](hci/personas.md#persona-1-fully-blind-adult-member-1-describe-mode) and [Describe task analysis](hci/task-analysis.md#task-1-describe-a-scene-member-1).
9. ✅ **HCI:** Built the [study analysis script](../study/analysis/README.md) for task time and success, SUS scoring, and charts. Verified it with synthetic study logs and two synthetic browser downloads in opposite condition orders. Confirm real phone exports and SUS transcription with Member 3 during the pilot.

**Phase 2 evidence.** All 20 harness photos returned valid replies in both modes across three runs. Pooled medians were under 3 s, and manual review found sensible directions in 14/20 photos. The covered-lens check and synthetic study analysis passed. Cue tuning and real pilot exports are pending.

#### Member 2: Read mode + feedback design + heuristic evaluation

1. ✅ Write and tune the **read prompt**: text in reading order, never guess unreadable text, `no_text_found` when empty. Now `read-v0.5`, tuned over four harness runs on 12 Read photos (`DECISIONS.md` → Read mode).
2. ✅ **Swipe left/right → switch mode**, mode name spoken + mode-change sound; **swipe down → stop speaking**.
3. ✅ **Long text:** split into sentences, speak in chunks, interrupt cleanly on a new tap.
4. ✅ **"I think…" wording** for low confidence, in `format.read.ts`; add tests.
5. ✅ **Error handling:** 1 retry on network/5xx, a spoken message for every `ErrorCode`, "taking longer than usual" after 6 s. The retry stays inside the 6 s limit, so a retry that runs late ends with "This is taking longer than usual" (`client.ts`, tests in `client.test.ts`).
6. ✅ **Haptic patterns** (`haptics.ts`) recognisable by feel and matched to the sound cues, so each event has a consistent sound + vibration + caption. Android only (iOS has no Vibration API). Patterns are provisional until tried by feel in the pilot.
7. **Reliability:** verify a test error reaches Sentry; check no images/keys in logs; error/mode-change cues tuned. Partly done: logs checked (no images, keys or read-out text), and `/dev.html` has a "send Sentry test error" button that sends nothing without a DSN. Left: a test error with the project's DSN, and cue tuning.
8. ✅ **HCI:** Day 4: write the **persona** (low-vision older adult reading labels) and **task analysis** (read a product label) in `docs/hci/`.
9. ✅ **HCI:** prepare the **heuristic evaluation** template (Nielsen's 10 heuristics, severity scale 0–4) and the **design-rationale** outline in `docs/hci/`. Ask each member for 5–10 lines on their feature's design decisions by Day 4.

**Phase 2 evidence.** In the `read-v0.5` harness run, all 24 Read replies (12 photos × Short and Detailed) were valid. The dark and blurry photos got the same caution in both lengths, nothing was completed on the cut-off photo, and no Short reply went over 40 words. Detailed had a median of 2.1 s, with none over 6 s. Short was timed while Gemini was overloaded, so it still needs a clean run. Speech, cues, haptics and the Read wording have unit tests and `/dev.html` buttons, and speech, cues and vibration were heard and felt on an Android phone. Still pending: a hand check of the v0.5 text, a Sentry test error with a DSN, and cue tuning.

**Done when:** labels, packaging and signs are read correctly, every failure produces a helpful spoken message, and the evaluation template and rationale outline are ready.

#### Member 3: Accessibility & personalisation + study design

1. ✅ **Gesture engine:** full map with our own pointer-event recognizer (`gestureRecognizer.ts`, not `@use-gesture/react`; see `DECISIONS.md`); generous thresholds; log every gesture (`log.debug('gesture', …)`); dispatch only the actions in `shared/events.ts`.
2. ✅ **Settings screen** (swipe up): gesture-driven and spoken: speech rate, default detail, single-tap mode, long-press time, captions + size, high contrast, sound cues, haptics, replay tutorial. Saved with `saveSettings()`.
3. ✅ **Single-tap mode** and **long-press → repeat last** working from settings.
4. ✅ **Captions** large, high-contrast, always matching speech; **high-contrast** theme (size and contrast set from settings).
5. **Spoken tutorial** on first launch: the user tries each gesture once.
6. ✅ **Camera polish:** orientation, permission-denied and no-camera cases, all spoken.
7. **HCI:** Day 4: write the **persona** (user with motor impairment / hard of hearing) and **task analysis** (change a setting) in `docs/hci/`.
8. **HCI: study design and ethics.** Finish `study/consent-form.md`, `study/session-script.md`, `study/counterbalancing.md`; prepare object/label sets A and B; write the SUS form and 3 interview questions; define the study events logged by `studyLog.ts`; plan blindfold and spotter safety and privacy (no faces or documents); recruit 6 participants by Day 4.

**Done when:** every setting works and is spoken, the tutorial teaches all gestures, and the full study kit (consent, script, counterbalancing, materials, participants) is ready for the pilot.

---

### Phase 3: Quality and pilot (Day 5, together)

1. **Morning: heuristic evaluation (led by Member 2).** Each member evaluates the **whole app on their own** (45 min, partly blindfolded) against Nielsen's 10 heuristics → `docs/hci/heuristic-evaluation.md`. Member 2 merges, rates severity, and assigns the top fixes.
2. **Swap testing:** each member tests **someone else's feature blindfolded** (1 → 2's, 2 → 3's, 3 → 1's) and files issues.
3. **Afternoon: pilot (led by Member 3)** with 2 people using the real session script. Fix the protocol and the app where it breaks.
4. **Feature freeze.** Only bug fixes after this.

### Phase 4: User study (Day 6, together)

1. Each member runs **2 of the 6 sessions**, following `study/session-script.md` and `study/counterbalancing.md`.
2. **Member 1** collects the exported JSON files into `study/data/` (never committed) and runs the analysis script after each session to catch missing data early.
3. **Member 2** watches Vercel logs and Sentry during sessions.
4. **Member 3** is on call for protocol questions and keeps a backup API key ready in case of rate limits.

### Phase 5: Delivery (Day 7, together)

1. **Member 1** runs the full analysis: task time and success by condition, SUS scores, charts, and writes the results section.
2. **Member 2** finishes `docs/hci/design-rationale.md` and the final heuristic-evaluation write-up, listing which issues were fixed.
3. **Member 3** writes the study method and limitations sections (including blindfolded sighted participants vs blind users, small sample, indoor only).
4. Each member analyses **their own feature**:
   - Member 1: describe tasks, response times
   - Member 2: read tasks, errors and recoveries
   - Member 3: settings used, gesture errors, comments on sounds/vibration/captions
5. Each member makes slides for their feature; present architecture and results together.
6. Record a **backup demo video** (in case the network fails during the live demo).
7. Each member writes Q&A for their feature **and their HCI lead area** in `docs/VIVA_PREP.md`.
8. **Practice viva:** each member answers questions on someone else's feature (1 → 3's, 2 → 1's, 3 → 2's).

---

## 5. Cut list (only if time remains after M2)

Auto-describe mode (speak when the scene changes) · spatial left/right audio · voice questions ("where's the door?") · Urdu · outdoor mode · on-device obstacle detection.
