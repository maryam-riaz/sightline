# Sightline: Work Split

**Principle:** every member owns **two HCI core features end to end** (design rationale → code → evaluation → viva), does an **equal share of all shared HCI work**, and can **explain every other member's features**.

> Fill in names in the first PR: Member 1 = ______ · Member 2 = ______ · Member 3 = ______

---

## 1. Who owns what

|                                   | **Member 1**                                                                                   | **Member 2**                                                                                       | **Member 3**                                                                                                           |
| --------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **HCI feature 1**                 | **Gesture interaction**: gesture map, whole-screen target, generous thresholds                 | **Spoken information design**: what is said and in what order, clock directions, short vs detailed | **Multimodal feedback**: sound cues, vibration, captions                                                               |
| **HCI feature 2**                 | **Learnability & onboarding**: spoken tutorial, consistent gestures across modes               | **Error prevention & recovery**: on-device image check, error messages, timeouts                   | **Accessibility & personalisation**: settings for low vision, motor, elderly, hard-of-hearing users                    |
| **HCI theory to defend**          | Fitts's Law, Norman's _mapping_ & _constraints_, learnability, consistency (Nielsen #4)        | Cognitive load, Nielsen #5 (error prevention) & #9 (error recovery), Grice's maxims of quantity    | Norman's _feedback_, Nielsen #1 (system status), inclusive design, WCAG / mobile accessibility                         |
| **Core-loop code**                | Camera capture (`src/input/camera.ts`)                                                         | Gemini backend (`api/`)                                                                            | Speech engine (`src/output/speech.ts`)                                                                                 |
| **Feature code**                  | `src/input/gestures.ts`, `modes.ts`, `App.tsx` (integration), `src/settings/onboarding.ts`     | `api/_lib/prompts.ts`, `src/ai/format.ts`, `src/ai/imageCheck.ts`, `src/ai/client.ts`              | `src/output/cues.ts`, `haptics.ts`, `Captions.tsx`, `src/settings/settings.ts`, `SettingsScreen.tsx`, `src/styles.css` |
| **Responsibility across the app** | **Study coordinator**: consent form, session script, counterbalancing, study operator flow; CI | **Reliability**: logging, Sentry, deployment, prompt test harness                                  | **Accessibility audit**: WCAG/mobile checklist; analysis script & charts                                               |
| **Persona to write**              | Elderly first-time smartphone user                                                             | Fully blind adult (primary user)                                                                   | Low-vision / hard-of-hearing user                                                                                      |
| **Task to analyse**               | Describe a scene (first use)                                                                   | Read a product label                                                                               | Change a setting                                                                                                       |

### Shared HCI work (everyone, equally)

| Activity             | Each member does                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Personas & scenarios | 1 persona + 1 scenario (table above) → `docs/hci/personas.md`                                                            |
| Task analysis        | 1 task (table above) → `docs/hci/task-analysis.md`                                                                       |
| Design rationale     | The rationale for **their 2 features** → `docs/hci/design-rationale.md`                                                  |
| Heuristic evaluation | **Independently evaluates the whole app** against Nielsen's 10 → `docs/hci/heuristic-evaluation.md`, then all merge      |
| User study           | Runs **2 of 6 sessions**; analyses the data for **their features**                                                       |
| Presentation & viva  | Presents their 2 features; writes Q&A for them in `docs/VIVA_PREP.md`; explains a teammate's feature at every teach-back |

---

## 2. How we work together

- **Contracts first:** `shared/` (API format, action/cue/log names, config). Any change = PR approved by **all three**.
- **Stubs and mocks keep everyone unblocked:** every function already exists. Replace the body, never the signature. `VITE_USE_MOCK_API=true` = no backend needed.
- **Test alone first:** `/dev.html` has buttons for each member's functions. Add buttons for anything new.
- **Review rule:** a PR is reviewed by the **owner of any area it touches** (otherwise any teammate).
- **Merge at least once a day.** Small PRs.
- **Teach-back at every milestone:** each member explains **another member's** feature in 2 minutes (rotation below).
- **Log everything** with `log.*`. Open the app with `?debug=1` to see logs on the phone.

| Teach-back     | Member 1 explains   | Member 2 explains   | Member 3 explains   |
| -------------- | ------------------- | ------------------- | ------------------- |
| M1             | Member 2's backend  | Member 3's speech   | Member 1's camera   |
| M2             | Member 3's features | Member 1's features | Member 2's features |
| M4 (mock viva) | Member 2's features | Member 3's features | Member 1's features |

---

## 3. Milestones

| Milestone              | End of | Result                                                                       | Exit check                                               |
| ---------------------- | ------ | ---------------------------------------------------------------------------- | -------------------------------------------------------- |
| **M0: Foundation**     | Day 1  | Everyone runs the app; repo on GitHub + Vercel; personas drafted             | Deployed URL works with mocks; `npm test` green          |
| **M1: Core loop**      | Day 3  | Real camera → real Gemini → real speech, on a phone                          | 10 captures in a row on Android, no errors in `?debug=1` |
| **M2: Feature freeze** | Day 5  | All 6 HCI features working; heuristic evaluation merged; pilot with 2 people | Only bug fixes after this                                |
| **M3: Study**          | Day 6  | 6 sessions done, data exported                                               | 6 JSON files in `study/data/` (not committed)            |
| **M4: Delivery**       | Day 7  | Analysis, slides, backup demo video, mock viva                               | Everyone passes the mock viva on a teammate's features   |

---

## 4. Step-by-step plans

### Day 0: everyone (≈ half a day, before Day 1)

1. Install **Node 22+** (`node -v`). On Windows, if `npm` is blocked: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.
2. Clone the repo → `npm install` → `copy .env.example .env.local` → `npm run dev` → open `http://localhost:5173/?debug=1`, tap the screen, watch the logs.
3. Open `/dev.html` and click every button once.
4. Read `README.md`, this file, `DECISIONS.md`, `CONTRIBUTING.md` and `shared/*.ts`.
5. Learn: the official React "Quick Start" (react.dev), "TypeScript for JavaScript Programmers" (typescriptlang.org), and Git branches & PRs.
6. Search the code for `TODO (Member N)` with your number. That's your list.

---

### Member 1: Gesture interaction · Learnability & onboarding

**Day 1 → M0**

1. Fill in team names in this file; open the first PR.
2. Write the **elderly first-time user persona + scenario** in `docs/hci/personas.md`.
3. Draft the **gesture map rationale** in `docs/hci/design-rationale.md`: why whole-screen gestures, why double-tap (not single) by default, what each gesture means and why. Cite Fitts's Law and Norman's mapping.
4. Set up CI on GitHub (the workflow already exists; check it runs on your first PR).

**Days 2–3 → M1** 5. `camera.ts`: real `getUserMedia` (rear camera) → resize to 768 px on a canvas → JPEG 0.7 → base64 without prefix. 6. Camera errors (permission denied, no camera) are **logged and spoken**: "Camera permission is needed…". 7. Test on your phone with `npm run dev:phone`: `/dev.html` → _start camera_ → _capture frame_. 8. `gestures.ts`: replace the single-tap stub with **double-tap → CAPTURE**. 9. Pair with Members 2 & 3 for the **M1 integration session** (1–2 h on a real phone).

**Days 4–5 → M2** 10. Full gesture map with `@use-gesture/react`: swipe ←/→ mode, long-press repeat, two-finger tap detail, swipe ↓ stop, swipe ↑ settings, three-finger long-press export logs. 11. Read `singleTapMode` and `longPressMs` from settings (Member 3's personalisation). 12. Log every recognised gesture: `log.debug('gesture', { kind, fingers, ms })`. Note how often gestures are missed during testing; this is evidence for your viva. 13. **Onboarding:** spoken tutorial on first launch that lets the user **try each gesture once** ("Now double tap to try it"); "replay tutorial" from settings. 14. Write the **task analysis: describe a scene (first use)** in `docs/hci/task-analysis.md`. 15. Study prep: finish `study/consent-form.md`, `study/session-script.md`, prepare object/label sets A and B, and the operator flow on `/dev.html`. 16. Day 5 morning: **independent heuristic evaluation** (45 min) → merge with the team → fix your top issues. 17. Day 5 afternoon: run the **pilot** (2 people) with the team.

**Day 6 → M3** 18. Run **2 study sessions**; collect the exported JSON. Make sure every session follows the script exactly.

**Day 7 → M4** 19. Analyse **gesture errors, repeats and first-use task time** from the logs. 20. Slides for your 2 features; Q&A in `docs/VIVA_PREP.md`; mock viva on Member 2's features.

**Done when:** a blindfolded first-time user completes the tutorial and captures successfully without help.

---

### Member 2: Spoken information design · Error prevention & recovery

**Day 1 → M0**

1. Deploy to **Vercel**; add env vars (`GEMINI_API_KEY`, `GEMINI_MODEL`). Check `/api/health`.
2. Create a **Gemini API key**; choose the current Flash model; record its free-tier limits in `DECISIONS.md`.
3. Write the **fully blind adult persona + scenario** (primary user) in `docs/hci/personas.md`.
4. Draft the **spoken information design rationale** in `docs/hci/design-rationale.md`: why clock directions, why summary first then objects, why max 3 objects for short (cognitive load), why "I think…".

**Days 2–3 → M1** 5. `api/_lib/gemini.ts`: real Gemini call (image + `buildPrompt`), JSON output, validate with `ModelOutputSchema`, return `modelMs`. 6. Map errors: quota → `RATE_LIMITED`, bad JSON → `MODEL_ERROR`. 7. Check on the deployed URL: `/dev.html` → _describe / short_ returns real results; search Vercel logs by `requestId`. 8. Collect **~20 test photos** (dark, blurry, cluttered, door, labels, signs; no faces) into `study/prompt-harness/photos/`. 9. **M1 integration session** with the team.

**Days 4–5 → M2** 10. Tune the **describe** and **read** prompts with the photo harness; record each `PROMPT_VERSION` in the results table. 11. Refine `format.ts` wording (short ≈ one breath; detailed ≤ 6 objects); keep `format.test.ts` green and add cases. 12. `imageCheck.ts`: on-device **brightness + blur check**. Bad photo → instant spoken advice, no upload. Choose thresholds from the harness photos; unit-test the maths. 13. Error recovery: client retry policy (1 retry on network/5xx), clear spoken messages for every `ErrorCode`, "taking longer than usual" after 6 s. 14. Reliability: Sentry DSN set; verify a test error appears; check no images or keys appear in logs. 15. Write the **task analysis: read a product label** in `docs/hci/task-analysis.md`. 16. Day 5 morning: **independent heuristic evaluation** → merge → fix your top issues. Day 5 afternoon: **pilot**.

**Day 6 → M3** 17. Run **2 study sessions**. Watch Vercel logs for errors during sessions; keep a backup API key ready.

**Day 7 → M4** 18. Analyse **response times (median), error/recovery events, pre-check catches**, and short vs detailed task time. 19. Slides; Q&A in `docs/VIVA_PREP.md`; mock viva on Member 3's features.

**Done when:** 20/20 harness photos give valid responses, dark/blurry photos are caught before upload, and every failure produces a helpful spoken message.

---

### Member 3: Multimodal feedback · Accessibility & personalisation

**Day 1 → M0**

1. Create the **Sentry** project and give the DSN to Member 2.
2. Write the **low-vision / hard-of-hearing persona + scenario** in `docs/hci/personas.md`.
3. Draft the **feedback design rationale** in `docs/hci/design-rationale.md`: which event gets which sound/vibration and why, why earcons + speech + captions (redundant modalities). Cite Norman's feedback and Nielsen #1.

**Days 2–3 → M1** 4. `speech.ts`: real `speechSynthesis`, interrupt (default on), rate from settings, English voice, split long text into sentences, `unlockSpeech()` for iOS. Log `speech.start/end/error`. 5. `cues.ts`: Web Audio synthesised capture / thinking loop / success / error cues; `unlockAudio()`. 6. Test every button in `/dev.html` with **eyes closed**: can you tell all cues apart? 7. **M1 integration session** with the team.

**Days 4–5 → M2** 8. `haptics.ts`: tune vibration patterns so each is recognisable by feel (deaf-blind users). 9. `Captions.tsx`: large, high-contrast, size from settings; captions always match speech. 10. `SettingsScreen.tsx`: **gesture-driven, spoken** settings: speech rate, default detail, single-tap mode, long-press time, captions + size, high contrast, sound cues, haptics, replay tutorial. Every change spoken and saved. 11. **Accessibility audit:** check the app against a WCAG / mobile accessibility checklist (contrast, target size, no time limits, status announcements) → findings in `docs/hci/heuristic-evaluation.md`. 12. Write the **task analysis: change a setting** in `docs/hci/task-analysis.md`. 13. Start the **analysis script** in `study/analysis/` using pilot JSON files. 14. Day 5 morning: **independent heuristic evaluation** → merge → fix your top issues. Day 5 afternoon: **pilot**.

**Day 6 → M3** 15. Run **2 study sessions**; enter SUS answers into the analysis input.

**Day 7 → M4** 16. Run the analysis: task time by condition, success rate, SUS by condition, charts for the slides. 17. Analyse **which settings people changed and feedback comments** about sounds, vibration and captions. 18. Slides; Q&A in `docs/VIVA_PREP.md`; mock viva on Member 1's features.

**Done when:** with eyes closed you always know what the app is doing (capturing, thinking, done, failed), and every setting works and is spoken.

---

## 5. Cut list (only if time remains after M2)

Auto-describe mode (speak when the scene changes) · spatial left/right audio · voice questions ("where's the door?") · Urdu · outdoor mode · on-device obstacle detection.
