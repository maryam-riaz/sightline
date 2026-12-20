# Heuristic evaluation

Each member evaluates the **whole app independently** (45 min, Day 5 morning, blindfolded for part of it), then we merge.
Severity: 0 = not a problem · 1 = cosmetic · 2 = minor · 3 = major · 4 = catastrophe.

## Nielsen's 10 heuristics

1. Visibility of system status
2. Match between system and the real world
3. User control and freedom
4. Consistency and standards
5. Error prevention
6. Recognition rather than recall
7. Flexibility and efficiency of use
8. Aesthetic and minimalist design
9. Help users recognise, diagnose, and recover from errors
10. Help and documentation

## Member 2's evaluation: method

An expert (heuristic) review by Member 2, **not user testing**: no participants were involved. I went through the whole app against the 10 heuristics above, using:

- the current code on `main` plus `m2/final`
- `/dev.html` and its flows
- the prompt harness results in `study/prompt-harness/results/`
- the phone checks recorded in `DECISIONS.md` (Member 1's smoke test, and speech, cues and vibration on an Android phone)

Problems found and fixed during my own work are included and rated as they were **before** the fix. Member 1's and Member 3's independent evaluations are added to the same table when they are merged (Found by column).

## Member 1 phone observations

These observations come from Member 1’s iPhone smoke checks and a browser recheck of the updated welcome. They cover the flows below. The full independent review, blindfolded swap test, and formal pilot are pending.

| Heuristic | Observation | Follow-up |
| --- | --- | --- |
| 5. Error prevention and 9. Error recovery | Covering the rear lens produced a too-dark caption and stopped before the API call. Uncovering it restored capture. | Keep this scenario in the pilot smoke check. |
| 1. Visibility of system status | Live Short Describe, Detailed Describe, and Read captions appeared on the phone. Speech worked after the phone was taken out of silent mode. | Check feedback with the participant’s phone and browser before the timed tasks. |
| 1. Visibility of system status (finding 11) | The first tutorial caption was clipped at the top on an iPhone. PR #14 uses a smaller welcome caption and puts the bystander warning below it. The updated layout fit at 320 × 480 and 390 × 640 in browser checks. | Recheck the welcome on the phone. The general long-caption finding remains open. |
| 1. Visibility of system status (finding 19) | The iPhone produced speech and captions but no vibration. The web vibration API used by Sightline is unavailable in Safari on iPhone. | Test vibration on Android Chrome and record which phone was used. |

## Findings

| #   | Heuristic | Problem | Where | Severity | Found by (M1/M2/M3) | Fix | Owner | Fixed? |
| --- | --------- | ------- | ----- | -------- | ------------------- | --- | ----- | ------ |
| 1   | 1 Visibility of system status | A double-tap during a capture did nothing and said nothing | `src/App.tsx` capture(), `src/input/modes.ts` | 3 | M2 | Tick vibration and "Still working. Please wait."; the capture carries on | M2 | Yes (5805560) |
| 2   | 4 Consistency and standards | The success chime played before photo advice from the AI ("It's too dark…") | `src/App.tsx`, `src/ai/format.ts` | 2 | M2 | Advice-only replies play the error cue and vibration, like the on-device check | M2 | Yes (5805560) |
| 3   | 9 Recover from errors | No output at all when the browser can't speak and captions are off | `src/App.tsx`, `src/output/speech.ts` | 3 | M2 | Captions shown whenever speech is unsupported; status says "no speech" | M2 | Yes (5805560) |
| 4   | 5 Error prevention | Read invented text with high confidence (a completed cut-off name, a wrong price) | `api/_lib/prompts.read.ts`, `src/ai/format.read.ts` | 4 | M2 | read-v0.3 to v0.5: read only what is visible, `[cut off]`, never complete; "I think it says" when unsure | M2 | Yes (7ef0736, 256939b) |
| 5   | 8 Aesthetic and minimalist design | Short Read read the whole label (139–142 words), the date after batch codes | `api/_lib/prompts.read.ts`, `src/ai/format.read.ts` | 3 | M2 | Key facts in a fixed order, at most 40 words, enforced by the app too | M2 | Yes (7ef0736) |
| 6   | 4 Consistency and standards | The same dark or blurry photo got a caution in one length but not the other | `api/_lib/gemini.ts` | 2 | M2 | Gemini decides `imageIssue` before the text (read-v0.5) | M2 (Member 1's file) | Yes (256939b) |
| 7   | 9 Recover from errors | No retry: one network drop or an overloaded Gemini (503) ended the attempt | `src/ai/client.ts` | 2 | M2 | One automatic retry inside the 6 s limit | M2 | Yes (`m2/final`) |
| 8   | 4 Consistency and standards | Two-finger tap in Read mode said "Short descriptions" / "Detailed descriptions" | `src/App.tsx`, `src/input/modes.ts` | 1 | M2 | `DETAIL_LABELS`: "Short reading. Key facts only." / "Detailed reading. All the text." | M2 | Yes (`m2/final`) |
| 9   | 10 Help and documentation (ethics) | No bystander or privacy notice in the app, although the proposal promises one | `src/settings/onboarding.ts` | 2 | M2 | `PHOTO_NOTICE` spoken in the tutorial's welcome | M2 (Member 3's file) | Yes (`m2/final`) |
| 10  | 1 Visibility of system status | No "still working" announcement while waiting; the app gives up after 6 s | `shared/config.ts`, `src/App.tsx` | 3 | M2 | Say "Still working" at about 5 s; move the cutoff towards the proposal's 20 s | M1, M2 (all three for `shared/`) | No |
| 11  | 1 Visibility of system status (WCAG 1.4.10) | Long captions are cut off at the top of the screen | `src/styles.css`, `src/output/Captions.tsx` | 3 | M2 | Caption the sentence being spoken, or keep the newest text in view | M3, M2 | No |
| 12  | 1 Visibility / 10 Help and documentation | First launch is silent, and the start text is hidden from screen readers | `src/settings/onboarding.ts`, `src/output/Captions.tsx` | 3 | M2 | A start text a screen reader can read: "Turn off TalkBack, then tap anywhere to start." | M3 | No |
| 13  | 3 User control and freedom | TalkBack must be off; left on, it takes the gestures and both voices speak | `DECISIONS.md` → Product | 3 | M2 | Explain it at the start (issue 12); report it as a limitation | All | No (accepted) |
| 14  | 6 Recognition rather than recall | Gestures are hidden after the tutorial, and unrecognised gestures get no feedback | `src/input/gestures.ts` | 2 | M2 | A short spoken hint after two unrecognised gestures in a row | M3 | No |
| 15  | 3 User control and freedom | Swipe down (stop speaking) also skips the whole tutorial | `src/settings/onboarding.ts` | 2 | M2 | Confirm the skip: "Swipe down again to skip the tutorial." | M3 | No |
| 16  | 6 Recognition rather than recall | "There is more text." doesn't say how to hear the rest | `src/ai/format.read.ts` | 2 | M2 | Add how: two-finger tap, then double tap (not in study sessions, where the length is fixed) | M2 | No |
| 17  | 3 User control and freedom | Swipe down can't cancel a capture that is still running | `src/App.tsx` | 1 | M2 | Swipe down while waiting cancels the request and says "Cancelled." | M2, M1 | No |
| 18  | 7 Flexibility and efficiency (WCAG 2.1.1, 2.5.1) | Every action needs touch gestures; no keyboard or single-pointer alternative for swipes and multi-finger taps | `src/input/gestureRecognizer.ts` | 2 | M2 | Keyboard shortcuts: Space capture, arrows mode, Esc stop, R repeat | M3 | No |
| 19  | 1 Visibility of system status | No vibration on iPhone, so deaf-blind iPhone users lose the haptic channel | `src/output/haptics.ts` | 2 | M2 | None in a web app; captions and sounds remain; report as a limitation | — | No (platform) |
| 20  | 9 Recover from errors | "Sorry, something went wrong" doesn't say what failed | `src/ai/format.read.ts` `formatError()` | 1 | M2 | "The service didn't answer. Please try again in a moment." | M2 | No |

### Finding details (Member 2)

Each finding: what happens, the evidence, and the fix or recommendation. Severity and status are in the table.

1. **Silent double-tap during a capture.** A second double-tap while waiting was ignored with only a log line, so the user could not tell whether the app had heard them. Evidence: `capture()` in `src/App.tsx` (still logs `ignored: 'busy'`); `DECISIONS.md` → Audio output. Fix: `BUSY_MESSAGE` and a tick vibration; tests in `modes.test.ts` and `say.test.ts`.
2. **Success chime before photo advice.** When Gemini found the photo too dark, the user heard the "answer ready" chime and then a problem. Evidence: `isImageAdvice()` tests in `format.test.ts`. Fix: the same error cue for the on-device check and for the AI's advice.
3. **No output without speech.** Some in-app browsers have no speech; with captions turned off nothing at all was shown. Evidence: `speechSupported()` in `speech.ts`; `?nospeech=1` reproduces it. Fix: captions are forced on and the status line says "no speech".
4. **Invented text said with confidence.** In read-v0.2, r07 Short completed a cut-off name ("Knorr Chattpata"), r07 Detailed wrote "SINCE 1838" where only "SINCE 1" is visible, and r11 Detailed gave "Rs. 35/-" for a Rs. 99 packet, all with high confidence. A wrong expiry date or dose said confidently can cause harm, hence severity 4. Evidence: `DECISIONS.md` → Read mode (v0.2 to v0.5 findings) and the result files. Fix: read-v0.3 to v0.5. In the v0.5 run nothing was completed on r07, and r11 read Rs. 99, hedged. The v0.5 text has not yet been checked by hand against the photos.
5. **Short read everything.** Short replies of 139 (v0.2) and 142 words (v0.3), with batch codes before the expiry date. Fix: key facts in a fixed order, at most 40 words (prompt and `capWords()`). v0.5: longest Short 27 words; r08 leads with the expiry date.
6. **Caution differed between lengths.** In v0.2 to v0.4 the dark or blurry flag differed between Short and Detailed for r11 or r12. Fix: `imageIssue` first in Read's schema (`READ_JSON_SCHEMA`). v0.5: the same flag in both lengths for all 12 photos.
7. **No retry.** In the 18 December run Gemini answered 503 for two photos (r05, r08), and each request simply failed. Fix: one retry after 400 ms on network or 5xx errors, never past 6 s; `client.test.ts`.
8. **Describe words in Read mode.** The two-finger tap said "Short descriptions" in Read mode, where the app reads rather than describes. Fix: `DETAIL_LABELS` in `modes.ts`, also used when the operator changes the study condition; `modes.test.ts`.
9. **No bystander notice.** The proposal promises a bystander warning. The consent form and session script cover it for study participants, but the app itself said nothing. Fix: `PHOTO_NOTICE` in the welcome, before the skip hint, so even a user who skips at once hears it; `onboarding.test.ts`.
10. **Waiting without words.** While waiting the user hears only the soft tick, and after 6 s "This is taking longer than usual. Please try again." The proposal targets an answer within 6 s in at least 70% of attempts and within 20 s in nearly all, with a spoken "taking longer" status. Evidence: Member 1's Describe v0.2 harness had 20/60 short and 15/60 detailed requests over 6 s. Read v0.5 Short had 5/12 over 6 s on an overloaded evening. `DECISIONS.md` → AI: "The proposed waiting announcement and later cutoff are still open." Recommendation: say "Still working" once at about 5 s and raise `REQUEST_TIMEOUT_MS` (a shared change).
11. **Long captions cut off.** `.app` is fixed with `overflow: hidden`, `.surface` aligns the captions to the bottom (`align-items: flex-end`), and `.captions__text` is 30 px (42 px extra large) with no height limit or scrolling. Text taller than the screen therefore runs off the top, and the start of the reading is lost. A Detailed reading can be over 200 words (v0.5 r05: 232). Found by reading `styles.css`; to confirm on a phone with a Detailed reading of a full page. Matters most for hard-of-hearing and deaf-blind users, who depend on captions.
12. **Silent first launch.** Browsers allow speech only after a touch, so "Tap anywhere to start the tutorial." is only a caption. Captions are `aria-hidden`, so a screen reader finds nothing but the page title "Sightline". A blind user who opens the link hears nothing and doesn't know what to do. Recommendation: one short text the screen reader can read, telling the user to turn TalkBack off and tap.
13. **TalkBack must be off.** Self-voicing is a deliberate decision (`DECISIONS.md` → Product, Screen readers). It costs the user an extra step every time, and if TalkBack stays on, both voices speak and TalkBack takes the gestures. Accepted as a limitation; issue 12 reduces it.
14. **Hidden gestures, silent misses.** After the tutorial the only way to review the gestures is settings → Replay tutorial (swipe up, swipe to the last option, double-tap). On the main screen `gestureToAction()` returns nothing for an unrecognised gesture or a single tap (outside single-tap mode), so the user gets no feedback. Recommendation: after two misses in a row, say one hint ("Double tap to take a photo. Swipe up for settings.").
15. **Stop also skips the tutorial.** The welcome is about 60 words long and runs straight into the first step, and swipe down, the gesture a user might try to stop it, skips the whole tutorial (`SKIP_GESTURE` in `onboarding.ts`). The app does say "Tutorial skipped. You can replay it from settings." Recommendation: confirm before skipping.
16. **"There is more text."** In the v0.5 run, 7 of 12 Short replies were marked as leaving text out. The user is told there is more but not how to hear it (two-finger tap, then double-tap again). Recommendation: name the gesture, except in study sessions where the length is fixed.
17. **No cancel.** Swipe down calls `stopSpeaking()` only: a running capture continues and its answer is spoken later. Recommendation: cancel the request while waiting.
18. **Touch only.** The recognizer handles pointer events only, and `keydown` is used just to unlock audio (`userGesture.ts`). Swipes (path-based) and two- or three-finger gestures have no alternative, except the description length in settings. Users of external keyboards or switch access can't operate the app.
19. **No vibration on iPhone.** The Vibration API is not available in iOS browsers (`haptics.ts` is a no-op there; `DECISIONS.md` → Tech stack). Platform limit; report it.
20. **Generic error.** `MODEL_ERROR`, `INTERNAL` and `NOT_IMPLEMENTED` all say "Sorry, something went wrong. Please try again." It says what to do but not what failed. After the automatic retry, this now means the service failed twice.

## WCAG 2.2 points for a non-visual interface (Member 2)

WCAG assumes web content used with assistive technology. Sightline deliberately replaces the screen reader, so a few criteria fail by design; they are listed so the trade-off is visible. Contrast, target size and the other visual checks are in Member 3's audit below.

| Criterion | Level | Result | Notes |
| --- | --- | --- | --- |
| 1.3.3 Sensory characteristics | A | Pass | Instructions never rely on position or shape ("double tap anywhere") |
| 1.4.2 Audio control | A | Pass | Swipe down stops speech; cues are under 300 ms |
| 1.4.4 Resize text / 1.4.10 Reflow | AA | Fail | Two caption sizes, but long captions are cut off (issue 11) |
| 2.1.1 Keyboard | A | Fail | Gestures only (issue 18) |
| 2.2.1 Timing adjustable | A | Partial | Hold time and single-tap mode are adjustable; the double-tap interval (0.5 s) is fixed |
| 2.5.1 Pointer gestures | A | Fail | Mode switch and stop need a swipe; no single-pointer alternative (issue 18) |
| 2.5.8 Target size (minimum) | AA | Pass | The whole screen is the target |
| 3.2.6 Consistent help | A | Pass, weak | Help (replay tutorial) is always in the same place in settings, but hard to reach (issue 14) |
| 3.3.1 Error identification | A | Pass | Every error code and photo problem has a spoken sentence with an action |
| 4.1.2 Name, role, value | A | Fail (accepted) | With a screen reader on, the app exposes nothing: captions are `aria-hidden` (issue 13) |
| 4.1.3 Status messages | AA | Fail (accepted) | Status is spoken by the app and captioned, not exposed through `aria-live` |

## Summary of Member 2's findings

| Severity | Fixed | Open | Total |
| --- | --- | --- | --- |
| 4 Catastrophe | 1 (4) | 0 | 1 |
| 3 Major | 3 (1, 3, 5) | 4 (10, 11, 12, 13) | 7 |
| 2 Minor | 4 (2, 6, 7, 9) | 5 (14, 15, 16, 18, 19) | 9 |
| 1 Cosmetic | 1 (8) | 2 (17, 20) | 3 |
| **Total** | **9** | **11** | **20** |

By heuristic: visibility of system status (1) has the most findings (5: one fixed, four open). Consistency (4: three, all fixed), user control (3: three, all open) and error recovery (9: three, two fixed) follow. The hardest heuristics to apply to an audio-only interface were visibility of system status and recognition rather than recall: there is nothing to see, so every state and every option has to be spoken or felt.

## Top 5 recommendations (Member 2)

1. **Speak while waiting, and wait longer** (issue 10, severity 3): "Still working" at about 5 s and a later cutoff, closer to the proposal's 20 s. Members 1 and 2; `shared/config.ts` needs all three.
2. **A first screen a blind user can hear** (issues 12 and 13, severity 3): a short screen-reader-visible text telling the user to turn TalkBack off and tap. Member 3.
3. **Captions that keep up** (issue 11, severity 3): caption the sentence being spoken, or keep the newest text in view. Member 3 with Member 2 (speech already splits text into sentences).
4. **Say how to hear more** (issue 16, severity 2): name the two-finger tap after "There is more text". Member 2, small change.
5. **Help when a gesture misses, and a safer skip** (issues 14 and 15, severity 2): a spoken hint after two unrecognised gestures, and a confirmation before skipping the tutorial. Member 3.

## Accessibility audit (Member 3)

| Check                                           | Pass/Fail | Notes |
| ----------------------------------------------- | --------- | ----- |
| Text contrast ≥ 4.5:1 (captions)                |           |       |
| Touch target ≥ 44×44 px (whole screen)          |           |       |
| No time limits the user can't control           |           |       |
| Every status change is announced (speech/sound) |           |       |
| Works without sound (vibration + captions)      |           |       |
| Works without sight (speech + sound)            |           |       |
| Speech rate adjustable                          |           |       |
