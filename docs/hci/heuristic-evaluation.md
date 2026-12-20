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

A review of the current code against WCAG 2.2 Level A and AA, **not user testing**. Sources: `src/styles.css`, `index.html`, `public/manifest.webmanifest`, the gesture code in `src/input/`, the output code in `src/output/`, the settings and tutorial in `src/settings/`, and `src/App.tsx`. Contrast ratios were calculated with the WCAG relative-luminance formula from the colours in `styles.css`. The worst case assumes a white scene behind the camera preview (35% opacity) under the caption box (80% black), which gives a background of #121212. Nothing here has yet been measured on a phone or checked with disabled users. Result: Pass, Partial or Fail; issue numbers refer to the findings table above.

### The team's checks

| Check | Result | Evidence | Where |
| --- | --- | --- | --- |
| Text contrast ≥ 4.5:1 (captions) | Pass | White caption text at least 18.8:1, yellow (#ffd400, high contrast) at least 13.1:1, in the worst case above. Status line (white at 80% opacity) 12.1:1. Settings: white 21:1, yellow 14.7:1, header and hint 13.1:1 | `src/styles.css` (`.camera`, `.captions`, `.settings`) |
| Touch target ≥ 44×44 px (whole screen) | Pass | The gesture surface covers the whole screen (`inset: 0`), and no action depends on where the finger lands. The only buttons are on the study operator's bar: 36 px tall, operator only, above WCAG's 24 px minimum | `src/styles.css` (`.surface`, `.study-bar button`), `src/input/gestures.ts` |
| No time limits the user can't control | Partial | The hold time is adjustable (0.4–1.5 s), and single-tap mode removes the 0.5 s double-tap interval. Fixed: a tap must end within 0.4 s and a swipe within 1.2 s, and a press between 0.4 s and the hold time is not recognised. There is no limit on listening: the last message can be repeated at any time | `src/input/gestureRecognizer.ts`, `src/settings/settingsMenu.ts` |
| Every status change is announced (speech/sound) | Partial | Mode, length, settings, capture, answer and every error are spoken and marked by a cue and a vibration. Silent: the first launch (issue 12), unrecognised gestures and stray taps (issue 14), and, with sound cues off, the wait for an answer (Task 3 in `task-analysis.md`) | `src/App.tsx`, `src/input/gestures.ts`, `src/output/cues.ts` |
| Works without sound (vibration + captions) | Partial | Every spoken sentence is captioned (on by default, and forced on when the browser can't speak), and every cue has a vibration pattern on Android. But there is no vibration on iPhone (issue 19), long captions are cut off at the top (issue 11), and nothing vibrates while waiting for an answer | `src/output/Captions.tsx`, `src/output/haptics.ts`, `src/styles.css` |
| Works without sight (speech + sound) | Partial | All output is spoken, and all input is whole-screen gestures. But TalkBack must be off (issue 13), the first launch is silent and hidden from screen readers (issue 12), and the gestures are taught only in the tutorial (issue 14) | `src/App.tsx`, `src/settings/onboarding.ts` |
| Speech rate adjustable | Pass | Six rates from 0.8 to 2 (default 1.1), saved and used from the very next sentence, the confirmation included. Values only step upwards, so slowing down passes the faster rates first (Task 3) | `src/settings/settingsMenu.ts`, `src/settings/useSettingsMenu.ts` |

### WCAG 2.2 checklist (A and AA)

Results agree with Member 2's WCAG points above, which are repeated here so the checklist is complete.

| Criterion | Level | Result | Evidence | Where |
| --- | --- | --- | --- | --- |
| 1.1.1 Non-text content | A | Pass | No informative images or icons. The camera preview is `aria-hidden` and only helps with aiming | `src/App.tsx` |
| 1.3.1 Info and relationships | A | Fail (accepted) | The settings list and the captions are `aria-hidden`, so their structure isn't exposed to assistive technology; the app speaks it instead (same trade-off as 4.1.2) | `src/settings/SettingsScreen.tsx`, `src/output/Captions.tsx` |
| 1.3.3 Sensory characteristics | A | Pass | Instructions never rely on position or shape ("double tap anywhere") | `src/settings/onboarding.ts`, `src/settings/settingsMenu.ts` |
| 1.3.4 Orientation | AA | Partial | In the browser the page works in either orientation. Installed as an app, the manifest locks it to portrait, which isn't essential for taking a photo | `public/manifest.webmanifest` |
| 1.4.1 Use of colour | A | Pass | Colour carries no meaning on its own: the current settings option also has a border and large text, and high contrast only changes the text colour | `src/styles.css` |
| 1.4.2 Audio control | A | Pass | Swipe down stops speech. Cues are under 300 ms and can be turned off | `src/output/speech.ts`, `src/output/cues.ts` |
| 1.4.3 Contrast (minimum) | AA | Pass | See the first check: at least 12.1:1 for all text | `src/styles.css` |
| 1.4.4 Resize text | AA | Fail | `user-scalable=no` blocks pinch zoom. The two caption sizes (30 and 42 px) are a 140% step, not 200%, and long captions are cut off (issue 11) | `index.html`, `src/styles.css` |
| 1.4.10 Reflow | AA | Fail | `.app` is fixed with `overflow: hidden`, so caption text taller than the screen runs off the top (issue 11). The settings list can't be scrolled by touch, but the current option is always shown in full at the top | `src/styles.css` |
| 1.4.11 Non-text contrast | AA | Pass | The current option's 3 px border is white (21:1) or yellow (14.7:1) on black | `src/styles.css` |
| 2.1.1 Keyboard | A | Fail | Gestures only; `keydown` just unlocks audio (issue 18) | `src/input/gestureRecognizer.ts` |
| 2.2.1 Timing adjustable | A | Partial | See the third check: hold time and single-tap mode are adjustable; the tap, double-tap and swipe timings are fixed | `src/input/gestureRecognizer.ts` |
| 2.2.2 Pause, stop, hide | A | Partial | The live camera preview moves all the time and can't be hidden. It helps with aiming, so it may count as essential. The thinking tick stops by itself | `src/styles.css` (`.camera`), `src/output/cues.ts` |
| 2.3.1 Three flashes or below threshold | A | Pass | No animation or flashing in the app's own content | `src/styles.css` |
| 2.4.2 Page titled | A | Pass | `<title>Sightline</title>` | `index.html` |
| 2.5.1 Pointer gestures | A | Fail | Mode switch and stop need a swipe; no single-pointer alternative (issue 18) | `src/input/gestures.ts` |
| 2.5.2 Pointer cancellation | A | Pass | Taps, double-taps and swipes act when the finger lifts. A long press acts during the hold, but it only repeats the last message, and sliding more than 30 px cancels it | `src/input/gestureRecognizer.ts` |
| 2.5.4 Motion actuation | A | Pass | No shake or tilt input | `src/input/` |
| 2.5.7 Dragging movements | AA | Pass | No drag and drop. Swipes are path-based gestures, covered by 2.5.1 | `src/input/gestureRecognizer.ts` |
| 2.5.8 Target size (minimum) | AA | Pass | The whole screen is the target. Study-bar buttons are 36 px tall and for the operator only | `src/styles.css` |
| 3.1.1 Language of page | A | Pass | `<html lang="en">`, and speech uses the phone's best English voice | `index.html`, `src/output/speech.ts` |
| 3.2.4 Consistent identification | AA | Partial | Gestures mean the same kind of thing on every screen (swipe left or right moves, double-tap acts, press and hold repeats). But swipe down stops speech on the main screen, closes settings and skips the whole tutorial (issue 15) | `src/input/gestures.ts`, `src/settings/onboarding.ts` |
| 3.2.6 Consistent help | A | Pass, weak | Help (replay tutorial) is always in the same place in settings, but hard to reach (issue 14) | `src/settings/settingsMenu.ts` |
| 3.3.1 Error identification | A | Pass | Every error code and photo problem has its own spoken sentence | `src/ai/format.common.ts`, `src/ai/format.read.ts` |
| 3.3.3 Error suggestion | AA | Pass | Each sentence names an action: "Try turning on a light", "Hold the phone still", "Try moving closer", "Please try again" | `src/ai/format.common.ts` |
| 4.1.2 Name, role, value | A | Fail (accepted) | With a screen reader on, the app exposes nothing: captions are `aria-hidden` (issue 13) | `src/output/Captions.tsx` |
| 4.1.3 Status messages | AA | Fail (accepted) | Status is spoken by the app and captioned, not exposed through `aria-live` | `src/output/say.ts` |

Not applicable: 1.2 (no audio or video content), 1.3.5, 3.3.2 and 3.3.7 (no form fields), 3.3.8 (no login), 1.4.13 (no hover content), 2.4.1, 2.4.3, 2.4.7 and 2.4.11 (one screen, with no controls for the user to focus; the study bar is for the operator), 3.2.1 and 3.2.2 (no focus or input changes). Not checked: 1.4.12 text spacing.

### Summary of the audit

| Result | Criteria | Count |
| --- | --- | --- |
| Pass | 1.1.1, 1.3.3, 1.4.1, 1.4.2, 1.4.3, 1.4.11, 2.3.1, 2.4.2, 2.5.2, 2.5.4, 2.5.7, 2.5.8, 3.1.1, 3.2.6 (weak), 3.3.1, 3.3.3 | 16 |
| Partial | 1.3.4, 2.2.1, 2.2.2, 3.2.4 | 4 |
| Fail | 1.3.1, 1.4.4, 1.4.10, 2.1.1, 2.5.1, 4.1.2, 4.1.3 (three accepted by design: 1.3.1, 4.1.2, 4.1.3) | 7 |

The visual checks pass: contrast, target size, colour and flashing. The failures are of two kinds. Three come from the decision to speak for the app instead of exposing it to a screen reader (`DECISIONS.md` → Product) and are accepted. Four can be fixed: captions and zoom (1.4.4, 1.4.10; issue 11) and a keyboard or single-pointer alternative (2.1.1, 2.5.1; issue 18). Of the team's seven checks, three pass and four are partial; the gaps are the silent moments and the channels missing on some phones.

### Top fixes (Member 3)

1. **Captions that keep up** (1.4.4, 1.4.10; issue 11): caption the sentence being spoken, or keep the newest text in view.
2. **A waiting signal without sound** (checks 4 and 5): a light vibration while waiting for an answer, at least when sound cues are off.
3. **Keyboard shortcuts** (2.1.1, 2.5.1; issue 18): Space to capture, arrows for the mode, Esc to stop, R to repeat.
4. **Drop the portrait lock** (1.3.4): remove `"orientation": "portrait"` from the manifest.
