# Sightline: Decisions Log

Settled decisions. To change one, open a PR that edits this file and explains why.

## Team

- **Split by feature, with the core built together:** Phase 1 (Days 1–2) pair-programs the core loop (camera → Gemini → speech); then Member 1 owns Describe mode, Member 2 Read mode, Member 3 Accessibility & personalisation. Each also looks after one core piece, one engineering area and one HCI lead area: user-study analysis (M1), heuristic evaluation and design rationale (M2), user-study design (M3). See WORK_SPLIT.md.
- Why: everyone understands the whole pipeline (viva), everyone has a feature to demo (CV), beginners learn by pairing, and the riskiest part is done by Day 2. HCI work (study, evaluation, rationale) is shared out so the workload is equal and nobody is code-only.
- **Rebalance (2026-11-23):** image check moved from M3 to M1 (thresholds come from M1's test photos), haptics from M3 to M2, study coordination split (design M3, execution and analysis M1). `prompts.ts` and `format.ts` are split per mode so M1 and M2 never edit the same file. The gesture engine only detects gestures; each member writes the handler for their own actions.
- Node.js **22.12+** required (`engines` in package.json, enforced by `.npmrc`).

## ⚠️ Shared contract changes

> **Read this after every pull.** Anything that changes `shared/` (the contract every member codes against) or the shared wiring in `src/App.tsx` is logged here, newest first. Each change needs all three members to know about it (`CONTRIBUTING.md`).

| Date       | File                 | Change                                                                                                                                                                                                                                                                                                                        | By  | Impact on others                                                                                                                                                               |
| ---------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-20 | `src/App.tsx`        | **Length announcement in the words of the mode** (also `src/input/modes.ts`, `src/settings/onboarding.ts`): the two-finger tap and the operator's condition change say `DETAIL_LABELS[mode][detail]`, so Read mode says "Short reading. Key facts only." / "Detailed reading. All the text." The tutorial's `WELCOME` now includes `PHOTO_NOTICE`, the bystander and privacy line (Privacy) | M2  | M1: Describe still says "Short descriptions" / "Detailed descriptions". M3: the welcome is one sentence longer; `onboarding.test.ts` checks the notice comes before the skip hint. Study logging unchanged. |
| 2026-12-12 | `src/App.tsx`        | **Audio follow-up fixes** (also `src/input/modes.ts`, `src/ai/format.ts`): `say()` now comes from `createSay()` in `src/output/say.ts` and dispatches a new `StateEvent` **`SPEECH_START`**: "speaking" only when no capture is running, and only the newest message sets "idle". A double-tap during a capture vibrates and says "Still working. Please wait." A server reply that is only photo advice (`isImageAdvice()`) plays the error cue, not success. Captions show when the browser can't speak (`speechSupported()`) | M2  | Call `say()` as before; don't dispatch `STATUS speaking` yourself. Speech during a capture no longer clears `capturing`/`thinking`, so a swipe or long-press while waiting can't let a second capture start. M1: describe replies that are only advice (nothing visible; dark or blurry with no objects) now play the error cue; a description with a caution keeps the success cue. Study logging unchanged. |
| 2026-12-12 | `src/App.tsx`        | **Sound cues and vibration follow the live settings**: one `useEffect` calls `bindCueSetting(() => currentSettings().soundCues)` and `bindHapticsSetting(() => currentSettings().haptics)` (new exports in `cues.ts` / `haptics.ts`). Speech, cues and haptics are now real (Interaction → Audio output); their existing signatures are unchanged | M2  | Additive. `speak()` now really speaks and **always resolves** (also when interrupted, stopped, failed or unsupported), so `SPEECH_DONE` always fires. Cues and vibration are silent when their setting is off. `playCue('success')` or `playCue('error')` also ends the thinking tick. |
| 2026-11-29 | `src/App.tsx`        | **User-study sessions run in the app** (also `shared/events.ts`, `src/main.tsx`): `?study=P03&cond=short` starts/resumes a session (`main.tsx`), operator bar `StudyBar` (`App.tsx`), the condition sets the detail level and two-finger tap is disabled during a study. `StudyEventName` += `'condition.start'`, `'gesture'` | M3  | Additive. Outside a study nothing changes. Study export format: `study/README.md` (M1: check it fits the analysis). The study buttons on `/dev.html` are now links to the app. |
| 2026-11-29 | `src/input/modes.ts` | **New `StateEvent` `SPEECH_DONE`**: back to `idle` only if the status is still `speaking` (one case in M2's file). `say()` in `App.tsx` dispatches it instead of `STATUS idle`                                                                                                                                                | M3  | Fixes a race: speech ending during a capture used to reset `capturing`/`thinking` to `idle`, so a second capture could start. Don't set `idle` from speech yourself.           |
| 2026-11-26 | `shared/events.ts`   | **`AppAction` gained `TUTORIAL_INPUT { gesture }`**; new `GestureName` type (moved here from `gestureRecognizer.ts`); `LogEventName` += `'tutorial.step'`                                                                                                                                                                     | M3  | Additive. If you `switch` over `AppAction`, add the case or a `default`. `GestureKind` in `gestureRecognizer.ts` still exists (now an alias).                                  |
| 2026-11-26 | `src/input/modes.ts` | **`Screen` gained `'tutorial'`** (one line in M2's file)                                                                                                                                                                                                                                                                      | M3  | On the tutorial screen every gesture goes to the tutorial; no real action runs (no capture, no mode change).                                                                   |
| 2026-11-26 | `src/App.tsx`        | **First launch opens the tutorial** (`onboarded === false` → `screen: 'tutorial'`, "Tap anywhere to start"); new `TUTORIAL_INPUT` case; settings → "Replay tutorial" starts it                                                                                                                                                | M3  | None for your handlers. To test the main screen on a fresh browser, finish or skip the tutorial once (swipe down).                                                             |
| 2026-11-25 | `shared/events.ts`   | **`AppAction` gained `SETTINGS_NEXT`, `SETTINGS_PREV`, `SETTINGS_CHANGE`** for settings-screen navigation                                                                                                                                                                                                                     | M3  | Additive, nothing breaks. The gesture engine sends them only on the settings screen. If you `switch` over `AppAction`, add the cases or a `default`.                           |
| 2026-11-25 | `src/App.tsx`        | **Settings are live** (`useSettingsMenu()` instead of reading `loadSettings()` once). `say()` uses the current speech rate; `Captions` takes `size`                                                                                                                                                                           | M3  | Read settings via `settings` (re-renders) or `currentSettings()` (inside callbacks). Don't call `loadSettings()` yourself in the app.                                          |
| 2026-11-25 | `src/App.tsx`        | `useAppGestures(onAction, { screen, singleTapMode, longPressMs })`: the gesture engine now gets the screen and tap settings                                                                                                                                                                                                   | M3  | None. Gestures map to actions in `src/input/gestures.ts` → `gestureToAction()`.                                                                                                |

## Product

| Decision       | Choice                                                                                                                                                                                                                                      | Why                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Project        | #12: Real-time scene understanding & audio description for visually impaired users                                                                                                                                                          | Completable, strong demo, CV value                                                 |
| Platform       | Mobile-first **web app** (PWA manifest)                                                                                                                                                                                                     | One codebase for Android + iOS + laptop, shareable link, no app-store setup        |
| Primary user   | **Fully blind** adults                                                                                                                                                                                                                      | Forces audio-first design                                                          |
| Also supported | Low vision (captions, high contrast), hard of hearing / deaf-blind (haptics, captions), motor impairments (single-tap mode, long-press timing, whole-screen target), cognitive / elderly (speech rate, short consistent phrasing, tutorial) | Inclusive design beyond the primary user                                           |
| Environment    | **Indoor**                                                                                                                                                                                                                                  | Safer to test; outdoor = future work                                               |
| Language       | **English**                                                                                                                                                                                                                                 | Other languages = future work                                                      |
| Screen readers | **Self-voicing app, screen reader OFF**                                                                                                                                                                                                     | TalkBack/VoiceOver capture custom gestures. Known limitation; documented in report |
| Modes          | Describe, Read                                                                                                                                                                                                                              | Ask (voice questions) and Auto-describe are stretch goals                          |
| Input          | Single photo on demand (not a video stream)                                                                                                                                                                                                 | Latency, cost and battery; blind users prefer on-demand info + alerts              |

## Interaction

The audio behavior below is the design target. The phone check verified the tutorial and feedback through captions. Speech, sound cues and vibration were heard and felt on an Android phone (Member 2).

| Gesture                                             | Action                  |
| --------------------------------------------------- | ----------------------- |
| Double-tap anywhere (single tap in single-tap mode) | Capture & describe/read |
| Swipe left / right                                  | Previous / next mode    |
| Long-press                                          | Repeat last             |
| Two-finger tap                                      | Short ↔ detailed        |
| Swipe down                                          | Stop speaking           |
| Swipe up                                            | Settings                |
| Three-finger long-press                             | Export logs (team only) |

**Settings screen** (swipe up to open). One option at a time, always spoken as "name: value, position":

| Gesture (in settings)                      | Action                         |
| ------------------------------------------ | ------------------------------ |
| Swipe right / left                         | Next / previous option (wraps) |
| Double-tap (single tap in single-tap mode) | Change the current option      |
| Long-press                                 | Repeat the current option      |
| Swipe down or up                           | Close settings                 |

**Spoken tutorial** (first launch, or settings → "Replay tutorial"; `src/settings/onboarding.ts`). "Tap anywhere to start", then one step per gesture: capture, switch mode, repeat, short/detailed, settings, stop. Each step explains the gesture and asks the user to try it; the right gesture moves on, a wrong one is named ("That was a swipe left") and the step repeats. Practice gestures never take a photo or change anything. **Swipe down skips the whole tutorial** (it is also the last step's gesture). Wording follows the settings ("tap" in single-tap mode, the real hold time).

- Options: speech rate, description length, single-tap mode, hold time to repeat, captions, caption size, high contrast, sound cues, vibration, replay tutorial (`src/settings/settingsMenu.ts`).
- Every change is spoken, saved to `localStorage` and **applied immediately** (a new speech rate is heard in the very next sentence).
- A new tap **interrupts** current speech.
- Sounds: capture, thinking loop, success, error, mode change, settings. Mode name is spoken on switch.
- Speech rate default 1.1, adjustable.
- Directions as **clock positions** relative to the camera (12 = ahead).
- Low confidence → "I think…". Bad images → actionable advice ("too dark, turn on a light").
- **On-device image check** (brightness + blur) runs before upload; obviously bad photos get instant advice with no API call (error prevention):
  - **Too dark:** mean luma < 10 and p95 < 24.
  - **Blurry:** mean luma ≥ 30 and Laplacian variance < 27.
  - *Status:* Provisional (based on 24 test photos, including one example each of lights-off, covered lens, and blurry). Mild hand shake is not detected on-device, so Gemini's `imageIssue` acts as the backstop.

### Audio output (Member 2, 2026-12-12)

Implemented in `src/output/` and covered by unit tests. Speech, cues and vibration were heard and felt on an Android phone.

- **Speech** (`speech.ts`, Web Speech API). A new message interrupts the current one; `{ interrupt: false }` queues it instead. `speak()` never rejects and always resolves: done, interrupted, stopped, error or unsupported. Long text is spoken in pieces of whole sentences, at most 150 characters each, because Chrome stops a single utterance after about 15 s. Each piece has a watchdog, so a voice that never reports its end can't hang the app.
- **Voice.** The best English voice: on-device first (works offline, starts faster), then the phone's English locale, then the browser default. Voices load in the background; until then the utterance's `lang` decides. `speak()` accepts optional `pitch`, `volume` and `voice`, but only speech rate has a setting so far.
- **No speech in the browser.** Logged once (`speech.error`, `reason: 'unsupported'`). Captions are then the only output left, so App.tsx **shows them even when the Captions setting is off**, and the status line ends with "no speech". Cues and vibration still work. To test this on a phone, add `?nospeech=1` to the URL: the app then behaves as if the browser had no speech.
- **Status line.** `say()` (`src/output/say.ts`) shows "speaking" only when no capture is running (`SPEECH_START`), so a mode name or "Still working" said while waiting never ends the capture's busy state. Only the newest message sets "idle": a message interrupted by a newer one no longer shows "idle" while the newer one plays.
- **Double-tap during a capture.** Never silent: a short tick vibration and "Still working. Please wait." (`BUSY_MESSAGE`, `modes.ts`). The running capture carries on; no second one starts.
- **Photo problems: one cue, whoever finds them.** The on-device check and the AI's `imageIssue` both play the error cue and vibration before the advice. For AI replies, `isImageAdvice()` (`format.ts`) checks whether the spoken reply is only advice; it builds the sentences from `formatImageIssue()`, so it never drifts from the wording. A description that still describes the scene and adds a short caution is an answer, so it plays the success cue.
- **Unlocking audio.** Browsers allow speech and Web Audio only after a user gesture, and iOS Safari only inside the touch event itself. Some gestures reach the app from a timer (single tap, long-press), so `userGesture.ts` unlocks on the raw touch: capture-phase `pointerup`, `touchend`, `click` and `keydown` on `window`, before the gesture engine runs. App.tsx's first-action unlock stays as a backup.
- **Cues** (`cues.ts`). Synthesised with Web Audio, no files. Each is under 300 ms and quieter than speech, and speech waits for a cue that is still playing. The thinking tick (every 650 ms) skips while speech plays, stops on the success or error cue, and stops by itself after `REQUEST_TIMEOUT_MS` + 20 s. A cue that can't play right now (audio locked or suspended) is skipped, never played late.
- **Haptics** (`haptics.ts`). Vibration API; a silent no-op on iOS and desktop browsers.
- **Settings.** "Sound cues" and "Vibration" are read live on every cue and vibration (bound from App.tsx). Speech has no mute, because it is the only output a blind user gets.
- **Screen readers.** Follows the Product decision (self-voicing, screen reader off). Captions are `aria-hidden` with no `aria-live` region, so they are never read a second time. A web page can't detect TalkBack or VoiceOver, so if one is on, both voices may speak.

### Read mode (Member 2, 2026-12-12)

Prompt `read-v0.5` (`api/_lib/prompts.read.ts`) and wording (`src/ai/format.read.ts`). v0.2 to v0.5 were each run once on the 12-photo Read set in both lengths (`study/prompt-harness/photos/read/`, `--mode read`; findings and a summary below). v0.4 moves the length rule to the top of the prompt and adds one worked example for Short. v0.5 has the same prompt text as v0.4 and asks Gemini for `imageIssue` first (see "Read field order"). v0.5 is the current version.

- **Short and Detailed apply to Read** (the same two-finger tap). In Read mode the tap says "Short reading. Key facts only." or "Detailed reading. All the text." (`DETAIL_LABELS`, `src/input/modes.ts`); Describe keeps "Short descriptions" / "Detailed descriptions". **Short:** at most 40 words, in a fixed order: name, expiry or best-before date, price, dose / quantity / weight, then warnings and instructions. A label such as "Expiry:" or "Price:" may come before a value, but **the value is copied exactly as printed** ("Expiry: EXP-21 11 27"), never reformatted or interpreted. Batch numbers, manufacturing codes and dates, barcodes, slogans, ingredients and nutrition tables are left out. The app enforces the 40 words too (`capWords()`): it cuts after the last full sentence that fits and says "There is more text." **Detailed:** all readable text in reading order. Since v0.4 the length rule is the first instruction after the task, and Short ends with one example ("Expiry: EXP-21 11 27. Price: Rs. 99. [more]"). That example uses the values printed on harness photo r02, so r02 alone can't show that Short picks the right facts.
- **Line breaks are pauses:** the AI often writes one printed line per line. The app turns each line break into a full stop (none is added after a line that already ends with punctuation), so lines are not spoken as one run-on sentence. Several "..." in a row are spoken as one.
- **What the text is on comes first**, from the AI's `summary`: "On a cereal box: Honey Oat Crunch." It is left out if the summary is empty or longer than 8 words.
- **Unsure → "I think it says: …".** The AI is told to read only what is visible (never what it knows about the product or brand), to copy letters and digits exactly, to copy prices, dates, phone numbers, weights and doses digit by digit, to write "..." for anything it can't read, and never to complete a cut-off or unclear word or number. Anything unclear, cut off or "..." means confidence "low". The app also hedges when the text shows "..." or `[cut off]`, even if the AI claims to be sure. Cut-off text adds "Part of the text is cut off. Try moving the phone back."
- **Photo quality is judged from the photo alone**, the same way for Short and Detailed. Since 2026-12-13 Read also asks Gemini for `imageIssue` first (see the next point), so the model decides about the photo before it writes the text.
- **Server and model (Member 1's files):** the server drops any objects in Read replies (`api/describe.ts`; logged as `droppedObjects`), and Read calls Gemini with temperature 0 (`api/_lib/gemini.ts`); Describe is unchanged.
- **Read field order (`api/_lib/gemini.ts`, flagged for Member 1's review, 2026-12-13; prompt version `read-v0.5`):** Gemini writes the reply fields in the order of the JSON schema it is given, and `ModelOutputSchema` puts `imageIssue` last, after `text`. For Read only, gemini.ts now sends the same schema reordered to `imageIssue, summary, objects, text, confidence` (plus Gemini's `propertyOrdering` key). The fields, types and zod validation are unchanged, and so is the server's reply (`shared/schemas.ts` is untouched). Describe keeps the original order. Result (v0.5 run): every photo now gets the same flag in Short and Detailed (r11 too dark and r12 blurry in both lengths; before v0.5 the flag differed on r11 or r12 in every run).
- **Dark or blurry photo:** the text that could be read, hedged, then the caution, as in Describe mode. Advice alone only when no text could be read (the photo's own advice if it had a problem, else "I don't see any text. Try moving closer."). Advice alone plays the error cue; text with a caution plays the success cue.
- **Markers, not new fields:** the AI writes `[cut off]` where text runs off the photo and ends a short reply with `[more]` when it left text out, so the shared reply format is unchanged. `parseReadText()` removes them in any spelling (`[Cut-off]`, `(more text)`, …) and never speaks a bracket. The harness counts how often each marker appears and in which spelling. If the model proves unreliable, move them into two optional schema fields (a team change).
- **v0.2 findings** (12 photos × 2 lengths, one run, 2026-12-12; text checked by hand against the photos):
  - 15/24 replies were valid. All 9 invalid ones failed only because the model returned objects; since v0.3 the harness reports objects as a warning.
  - Invented text with high confidence in 3 replies: r07 Short completed a cut-off name ("Knorr Chattpata"), r07 Detailed wrote "SINCE 1838" when only "SINCE 1" is visible, and r11 Detailed gave the price "Rs. 35/-" when the packet says Rs. 99.
  - `[cut off]` was used 0 times; on r07 Detailed the model wrote "Knor..." instead.
  - Short exceeded 40 words once (139 words), and didn't put key information first (r01 started with "FULL MEAL Rs. 99"; r02 read batch codes before the expiry date).
  - Dark or blurry was flagged in Short but not in Detailed for the same photos (r11, r12).
  - Text correct: Short 8/12 (3 partly, 1 wrong), Detailed 7/12 (3 partly, 1 wrong, 1 to check).
- **v0.3 findings** (same set, one run, 2026-12-12; not yet checked by hand):
  - 24/24 replies were valid. The server log showed the model returned no objects at all (`droppedObjects` 0 in all 24).
  - r07 used `[cut off]` in both lengths and completed nothing ("Kno... [cut off]").
  - Short still copied labels from top to bottom: r06 142 words (the app speaks 31), r01 started with "FULL MEAL Rs. 99", and r02 still put the manufacturing and batch codes before the expiry date.
  - The dark/blurry flag still differed between lengths (r11: Short none, Detailed too dark; r12: Short blurry, Detailed none). Fixed in v0.5 (see "Read field order" above).
  - r11 Detailed gave "Rs. 90/=" (the packet says Rs. 99), now with low confidence and too dark, so the app hedges it. r08 Detailed started with "Maggi Atta Noodles" on a Knorr pack (low confidence).
  - Slower: 7 of 24 replies took more than the app's 6 s timeout (Detailed p90 13.8 s, against 2.9 s for v0.2). The slow replies were neither long nor repeating, and almost all the time was inside the Gemini call.
- **v0.4 findings** (same set, one run, 2026-12-12/13; not yet checked by hand):
  - 23/24 valid, no objects. The laptop went into standby during Detailed r03, r04 and r05 (28, 103 and 167 minutes, matched to the Windows event log), so those three timings are meaningless, and r05 failed when the connection dropped.
  - Speed is back with temperature 0 still on: Short median 1.9 s (max 4.7 s); Detailed median 2.0 s (max 3.5 s) on the 9 timings not hit by standby. Nothing went over 6 s, so the v0.3 slowness was probably on Gemini's side, not temperature 0.
  - Short: r06 was 48 words (the app speaks 31); r02 led with the expiry date ("EXP-21 11 27. Price: Rs. 99. [more]", the prompt's own example); r01 still started with "FULL MEAL Rs. 99"; r08 led with manufacturing codes.
  - r07: Detailed "Knor [cut off]" is right, but Short wrote "Knorr [cut off]" (completed; low confidence, so hedged).
  - r11: still too dark only in Detailed, where the price was "Rs. 70/-" (a different wrong guess in every run: 35, 90, 70; the packet says 99), hedged. r12: no flag in either length, so the lengths agree, but neither notices the blur.
  - r06 Detailed also read the laptop's keyboard keys ("4 $ 5 % 6 & …").
- **v0.5 findings** (same set; Short on 2026-12-18, with r05 and r08 rerun on 2026-12-20 after Gemini returned 503 errors for them; Detailed run in full on 2026-12-20; not yet checked by hand):
  - 24/24 valid. No reply has objects, but the server removes them in Read, so only the server log (`droppedObjects`) would show whether the model still sends any.
  - The dark/blurry flag now matches in both lengths on all 12 photos: r11 too dark, r12 blurry, r10 no text found, the rest none.
  - r11 Detailed read the price right for the first time ("Rs. 99/-"; earlier runs said 35, 90 and 70), with low confidence and too dark, so the app hedges it. r11 Short left the price out ("FULL MEAL Knorr Chatt Patta [more]").
  - r07: nothing completed in either length (Short "Kno... [cut off]", Detailed "Knor [cut off]"), both with low confidence.
  - Short: all 12 within 40 words (longest 27, r06; it was 142 in v0.3 and 48 in v0.4). r01 now starts with the name ("Knorr Chatt Patta. FULL MEAL. Rs. 99."). r08 leads with the expiry date and leaves out the manufacturing codes ("Expiry: EXP-21 11 [cut off]. [more]"), so the order rule works on a photo other than the prompt's example. r02 still copies the example word for word.
  - Detailed: r06 did not read the keyboard keys this time (the prompt says nothing about them, so this may not last), and r08 no longer names Maggi. r09 has a phrase to check against the photo ("from base underground water sources"), with low confidence, so it is hedged.
- **Study impact:** the Read task now differs between the Short and Detailed conditions. Short gives the key facts in about 40 words; Detailed reads the whole label (about 200 words on a busy one). `study/analysis/README.md` describes this, and the Read task timings now depend on the condition.

#### Read prompt v0.2 to v0.5: summary and latency (2026-12-20)

One run per version on the same 12 photos in both lengths (24 replies per run).

| Check                                           | v0.2                  | v0.3           | v0.4                      | v0.5           |
| ----------------------------------------------- | --------------------- | -------------- | ------------------------- | -------------- |
| Valid replies                                   | 15/24 (9 had objects) | 24/24          | 23/24 (1 lost to standby) | 24/24          |
| r07: cut-off name                               | completed, sure       | not completed  | Short completed, hedged   | not completed  |
| r11 Detailed price (packet says Rs. 99)         | Rs. 35, sure          | Rs. 90, hedged | Rs. 70, hedged            | Rs. 99, hedged |
| Same dark/blurry flag in both lengths           | no (r11, r12)         | no (r11, r12)  | no (r11)                  | yes, all 12    |
| Longest Short                                   | 139 words             | 142 words      | 48 words                  | 27 words       |
| Short leads with name or expiry (r01, r02, r08) | no                    | no             | r02 only (the example)    | yes            |

**What each version fixed:**

- **v0.3:** read only what is visible; copy prices, dates, numbers and doses digit by digit; write "..." for anything unreadable; never complete a cut-off word (with a `[cut off]` example); `objects` always empty; Short at most 40 words in a fixed order. Temperature 0 for Read, and the server drops objects. The app caps Short at 40 words and hedges on "..." or `[cut off]`.
- **v0.4:** the length rule moved to the top, with one worked example for Short. The app speaks line breaks as pauses and merges repeated "...".
- **v0.5:** same prompt text; Gemini writes `imageIssue` before `text`.

**Latency of v0.5** (whole request, as timed by the harness):

- **Detailed** (2026-12-20): median 2.1 s, p90 3.2 s, max 3.6 s. None over the app's 6 s timeout, and the median is under the 3 s target.
- **Short:** the 2026-12-18 timings are not reliable. Gemini was overloaded that evening (the two 503 errors above), and 5 of 12 Short replies took over 6 s (median 5.9 s, p90 13.0 s, max 24.4 s), almost all of it inside the Gemini call. The two Short reruns on 2026-12-20 took 3.0 s and 2.5 s, and v0.4 Short, with the same prompt text and temperature, had a median of 1.9 s. A Short-only rerun (`--mode read --detail short`, 12 requests) would give a clean number before the pilot.

**Still open:**

- Only v0.2 was checked by hand against the photos. From v0.3 on, the "Text correct?" column in the results is empty, so the accuracy figures above are v0.2's. A hand check of the 24 v0.5 replies needs no requests. Check also r11 Detailed "SINCE 1838" (v0.2 invented these digits on r07) and the r09 phrase above.
- One run per version, and Gemini's speed changed from day to day, so the differences between versions are indications, not measurements.
- r02 can't show that Short picks the right facts, because it matches the prompt's example. r08 is the evidence for the order rule.
- Keyboard keys and screen buttons in Detailed (TODO in `prompts.read.ts`) are not handled by the prompt yet.

## AI

- **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`, set in the `GEMINI_MODEL` env var; stable, July 2026) via `@google/genai`, JSON output validated with zod.
  - Why: the fastest Gemini tier, and latency matters most (target median < 3 s). Indoor scene description does not need deep reasoning. The free tier costs nothing. First real test: about 1.2 s model time on a 612 px photo.
  - Switching models is an env-var change plus a redeploy, no code change.
  - Limits: free tier is free of charge; paid tier is $0.30 input / $2.50 output per 1M tokens. Rate limits (RPM / TPM / RPD): 15 / 250,000 / 500
Limits apply per Google Cloud project, not per API key, and the daily quota resets at midnight Pacific time (about 13:00 in Pakistan).
- `gemini-3.7-flash` was deprecated and silently rerouted by Google, so use a stable model name and check Google's deprecations page before the study.
- The model returns structured JSON (`shared/schemas.ts`); **our code** builds the spoken sentence (`src/ai/format.ts`).
- Describe v0.2 asks for a one-sentence summary of up to 10 words and up to 3 objects in short mode. Detailed mode allows an 18-word summary and up to 6 objects. The allowed clock positions are 10, 11, 12, 1, and 2.
- Captures are encoded as JPEG at quality 0.7, with the longer side capped at 768 px.
- The client aborts after 6 s. A timeout while waiting for headers or reading the body reports `TIMEOUT` and shows “This is taking longer than usual. Please try again.” Regression tests cover both delays and preserve `MODEL_ERROR` for malformed JSON. The proposed waiting announcement and later cutoff are still open.
- **One automatic retry** (Member 2, 2026-12-20, `src/ai/client.ts`): after a network failure or a 5xx reply (Gemini overloaded, server error), the client waits 400 ms and tries once more with the same `requestId`. Never after a 4xx (bad request, image too large, rate limited), a malformed reply or its own timeout. Both tries share the one 6 s limit, so the user never waits longer than before: a retry that runs past it ends as `TIMEOUT` ("This is taking longer than usual"), and with less than 1 s left after the pause there is no retry and the first error is spoken. A failure that is retried is logged as a warning, so it reaches Sentry only if the retry fails too. Tests: `client.test.ts`.
- Prompts are versioned. Check `x-prompt-version` on the deployment used for the pilot.

### Member 1 verification (2026-12-05)

- The [v0.2 phone-photo harness](../study/prompt-harness/README.md#results-per-prompt-version) used 20 photos and three runs per mode. Each mode returned 60/60 valid replies. Short had a 2.80 s median and 8.87 s p90, with 20/60 requests over 6 s. Detailed had a 2.29 s median and 9.72 s p90, with 15/60 over 6 s. Manual review found sensible directions in 14/20 photos. The harness waited for server replies that the app would have cancelled at its cutoff.
- On the phone, the tutorial and captions worked. The covered-lens check showed the too-dark caption and stopped before the API call, and capture worked again after uncovering the lens. Live captions were checked in short Describe, detailed Describe, and Read. The logged short request took 2.93 s client-side and 1.85 s in Gemini.
- The live phone test used a backend whose health endpoint reported `e0efa9b`. The prompt version for that run was unverified. Repeat the smoke check on the pilot deployment and record its response header. Speech, sound cues and vibration have since been heard and felt on an Android phone (Member 2).

## Tech stack

| Layer     | Choice                                                            | Why                                                                                                                                                                                                                   |
| --------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend  | Vite + React + TypeScript                                         | Largest ecosystem/help for a first-time team, top CV value, path to React Native later. Flutter rejected for web: canvas rendering, slow load, weaker web accessibility                                               |
| Gestures  | Own pointer-event recognizer (`src/input/gestureRecognizer.ts`)   | `@use-gesture/react` has no double-tap, two-finger tap or three-finger long-press; a small pure recognizer is unit-tested, logs every gesture (including unrecognised ones) and has one place for generous thresholds |
| Camera    | `getUserMedia` + canvas                                           | Built-in; canvas does the resize                                                                                                                                                                                      |
| Speech    | Web Speech API                                                    | Free, instant, interruptible                                                                                                                                                                                          |
| Sounds    | Web Audio API (synthesised)                                       | No audio files; spatial audio possible later                                                                                                                                                                          |
| Haptics   | Vibration API                                                     | Android only; iOS falls back to sounds                                                                                                                                                                                |
| Backend   | Vercel serverless function (Node + TS)                            | Hides the API key, same repo, free HTTPS, no server to run                                                                                                                                                            |
| Contracts | `zod` in `shared/`                                                | Same validation on both sides of the API                                                                                                                                                                              |
| Errors    | Sentry (frontend) + structured JSON logs (backend)                | See Logging                                                                                                                                                                                                           |
| Tests     | Vitest                                                            | Pure logic: formatter, state machine, contracts, API handler                                                                                                                                                          |
| PWA       | Static `manifest.webmanifest` (no service worker / offline cache) | Full-screen "Add to Home Screen" without caching bugs                                                                                                                                                                 |
| CI        | GitHub Actions: typecheck, lint, test, build                      | Catches breakage before merge                                                                                                                                                                                         |
| Hosting   | Vercel (preview deploy per PR)                                    | Test any branch on a phone via its preview URL                                                                                                                                                                        |

## Logging & debugging

- **Client logger** (`src/lib/logger.ts`): structured JSON, levels, sessionId, version; last 500 events kept in localStorage; `?debug=1` on-screen panel; export to JSON.
- **Request IDs**: every capture gets a `requestId`, sent as `x-request-id` and logged on both sides. Search Vercel logs for it to trace one tap end to end.
- **Server logs**: one JSON line per event (`describe.start`, `describe.done`, `describe.error`) with timings.
- **Sentry**: crashes and `log.error` calls, with log entries as breadcrumbs. Release = git commit. No screenshots or replay. Nothing is sent without `VITE_SENTRY_DSN`. To check that reports arrive: `/dev.html` → "send Sentry test error" (`sendTestError()`, `src/lib/sentry.ts`); without a DSN it reports "not sent". The log calls were checked on 2026-12-20: they carry codes, lengths, counts and timings, never images, keys or the text that is read out.
- **Study logs** (`src/study/studyLog.ts`): separate from debug logs; exported per participant.
- **Never logged**: images or base64, API keys, full prompts with user data.

## Privacy

- Images go to Google (Gemini) and are **not stored** by us.
- On the Gemini **free tier**, Google may use submitted data to improve its products (the paid tier does not). Participants avoid faces and documents, and the consent form must say that photos go to Google.
- Consent form mentions this; participants avoid filming faces/documents.
- **Bystander notice in the app** (Member 2, 2026-12-20; the proposal's ethics section): the tutorial's welcome says "Photos are sent to Google Gemini to be described, and Sightline does not keep them. Please don't point the camera at other people." (`PHOTO_NOTICE`, `src/settings/onboarding.ts`). It comes before the skip hint, so a user who skips the tutorial has still heard it.
- `.env.local` is git-ignored; the Gemini key lives only in Vercel env vars.

## Evaluation

- The [study kit merged in PR #9](https://github.com/maryam-riaz/sightline/pull/9) specifies six blindfolded sighted participants, a spotter, and about 25 minutes per session.
- Within-subjects: **short vs detailed** descriptions, order counterbalanced. Since `read-v0.2` the condition also changes Read mode (short: key text first, about 40 words; detailed: all text). See Interaction → Read mode.
- Tasks: find a specific object; read a product label.
- Measures: task time, errors (from logs), SUS, 3 interview questions.
- M3 designs the protocol and materials; M1 collects the data and runs the analysis. Limitation to report: blindfolded sighted participants are not blind users.

## Open items (fill in as they are decided)

- [x] Exact `GEMINI_MODEL`: `gemini-3.5-flash-lite`
- [x] Free-tier rate limits (RPM / TPM / RPD): read from AI Studio and fill in under AI
- [x] Image-check thresholds (brightness, sharpness): provisional values added under Interaction (mean luma < 10 & p95 < 24 for dark; mean luma ≥ 30 & Laplacian variance < 27 for blurry)
- [ ] Backup key / fallback provider (a backup key must come from a different Google Cloud project, because limits are per project)
- [ ] Team names per member (`WORK_SPLIT.md`)
- [ ] Split `prompts.ts` / `format.ts` per mode (first PR)
- [x] Build the analysis for `sightline-study-v1` and verify it on synthetic sessions generated by the app's logger.
- [ ] Confirm a real phone export and the SUS transcription with Member 3 in the pilot.