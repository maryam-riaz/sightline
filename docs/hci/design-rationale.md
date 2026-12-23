# Design rationale

For each feature: **Problem → Decision → Alternatives considered → HCI principle → Evidence** (pilot/study data, added on Day 7).

## Shared core (all three)

HCI principles used throughout: Nielsen's heuristics (numbered as in `heuristic-evaluation.md`), Fitts's Law, consistency and minimal memory load, and WCAG's perceivable / operable / understandable / robust. Evidence links point to `DECISIONS.md`, tests and the prompt harness.

### One tap, one answer: photo on demand instead of live video

- **Problem.** A blind user wants information when they ask for it. A running commentary competes with the sounds of the room, drains the battery and data, and would use up the team's Gemini limit (500 requests a day) within minutes.
- **Decision.** One photo per double-tap and one spoken answer. Each stage has its own cue: a click for the photo, soft ticks while waiting, then a chime or a buzz before the speech. A new tap interrupts whatever is being said.
- **Alternatives.** Live video with continuous description (Auto-describe, on the cut list). Continuous live text reading, as in some reading apps. A voice-question mode (Ask, a stretch goal).
- **HCI principles.** User control and freedom (#3): the user decides when to ask. Visibility of system status (#1): every stage is heard. Minimal memory load: one answer at a time, repeatable with a press and hold.
- **Evidence.** [Product → Input](../DECISIONS.md#product) and [AI](../DECISIONS.md#ai) (rate limits). One Read answer took a median 2.1 s in the v0.5 Detailed harness run ([Read mode](../DECISIONS.md#read-mode-member-2-2026-12-12)). A live stream would need many requests per minute.

### Self-voicing app instead of screen-reader integration

- **Problem.** TalkBack and VoiceOver take over touch: a double-tap activates the focused element and swipes move the focus. Our whole-screen gestures would never reach the app.
- **Decision.** Sightline speaks for itself (Web Speech API) with the screen reader turned off. Captions are `aria-hidden`, with no `aria-live` region, so nothing is read twice. Speech waits for a cue that is still playing, so a chime and the first word never overlap.
- **Alternatives.** A standard accessible page with buttons and `aria-live` regions read by the screen reader (no custom gestures, and the user has to find buttons). A native app, with more control over the platform's accessibility services but no single shareable link and more work for the team.
- **HCI principles.** Consistency and minimal memory load: one gesture set and one voice everywhere in the app. Fitts's Law: the whole screen is one target. Visibility of system status (#1): the app decides exactly when status is spoken.
- **Trade-offs.** The user has to turn the screen reader off and on, first launch is silent, and WCAG 4.1.2 and 4.1.3 fail while a screen reader is on (open issues 12 and 13 in `heuristic-evaluation.md`).
- **Evidence.** [Product → Screen readers](../DECISIONS.md#product) and [Audio output → Screen readers](../DECISIONS.md#audio-output-member-2-2026-12-12). Speech, cues and vibration were heard and felt on an Android phone. The study's background questions ask whether participants have used a screen reader (`study/session-script.md`).

### Privacy: what leaves the phone

- **Problem.** Photos can show other people, documents and the inside of a home. On Gemini's free tier, Google may use submitted data.
- **Decision.**
  - Each photo goes from the phone to our serverless function and on to Google Gemini, and is not stored by us. The API key stays on the server.
  - The on-device check rejects unusable dark or blurry frames before any upload.
  - Logs carry codes, lengths, counts and timings, never images, keys or the text that is read out. Sentry has no session replay or screenshots, and sends nothing without a DSN.
  - The tutorial's welcome says that photos go to Google Gemini and are not kept, and asks the user not to point the camera at other people (`PHOTO_NOTICE`). The consent form says Google may keep photos sent from its free service.
- **Alternatives.** Text recognition on the phone only: more private, but no scene description, and weaker on dark or curved labels in a web app. Keeping photos to tune the prompts: rejected; the harness uses the team's own test photos instead.
- **HCI principles.** The proposal's ethics: no photos stored, a bystander warning, not a safety or navigation aid (consent form). Informed consent and data minimisation.
- **Evidence.** [Privacy](../DECISIONS.md#privacy) and [Logging](../DECISIONS.md#logging--debugging) in `DECISIONS.md`. `sentry.test.ts` (nothing sent without a DSN) and `onboarding.test.ts` (the notice comes before the skip hint). The log calls were checked on 2026-12-20.

## Member 1: Describe mode

### Clock directions and distances

- **Problem.** A list of objects gives the user little help locating one relative to the phone.
- **Decision.** Describe v0.2 uses 10, 11, 12, 1, and 2 o’clock for objects in the camera’s view. The formatter says “ahead” for 12 and adds a distance cue when useful.
- **Alternatives.** Simple left, ahead, and right labels give fewer positions. A full clock face allows positions outside the frame.
- **HCI principle.** Match between the system and the real world. A familiar clock face gives users a reference for where to aim or search.
- **Evidence.** The [v0.2 harness](../../study/prompt-harness/README.md#results-per-prompt-version) found no out-of-range positions in the 120 phone-photo replies. Manual review found sensible directions in 14/20 photos. Direction usefulness in a timed Find task still needs study evidence.

### Short vs detailed descriptions

- **Problem.** A user scanning a room may need a quick overview. A user looking for one object may want more context.
- **Decision.** Short mode asks for a summary of at most 10 words and up to three objects. Detailed mode allows 18 words and up to six objects. A two-finger tap switches description length in normal use. The operator controls the condition in a study session.
- **Alternatives.** One fixed length would be simpler to teach. Two lengths give users control over how much they have to listen to.
- **HCI principles.** Flexibility and efficiency of use, and minimalist design. Both modes put the useful information first.
- **Evidence.** Both live caption lengths worked on a phone. The [harness](../../study/prompt-harness/README.md#findings) shows that answers can differ between runs and modes. The study will compare Find performance and usability before drawing conclusions about which length helps.

## Member 2: Read mode

### Reading long text in chunks

- **Problem.** A label or a page can be over 200 words. A blind user can't skim, and Chrome stops a single long utterance after about 15 s. Listening through batch numbers to reach the expiry date wastes time.
- **Decision.**
  - Speech is split into whole sentences of at most 150 characters, each with a watchdog, so a voice that never reports its end can't hang the app.
  - A new tap interrupts, swipe down stops, and press and hold repeats.
  - A printed line break is spoken as a pause, and several "..." in a row as one.
  - In Short, the app enforces the 40-word limit too: it cuts after the last whole sentence and says "There is more text."
- **Alternatives.** One long utterance (cut off by the browser). Word-by-word or line-by-line navigation, as with a screen reader: more control, but more gestures to learn. Always reading everything: v0.2's Short replies reached 139 words.
- **HCI principles.** User control and freedom (#3): interrupt, stop, repeat. Aesthetic and minimalist design (#8): the key facts first. Recognition rather than recall (#6): the app repeats, so the user doesn't have to remember.
- **Evidence.** `speech.test.ts` (chunking, interrupting, watchdog) and `format.read.test.ts` (40-word cap, line-break pauses). The longest Short reply fell from 139 and 142 words (v0.2, v0.3) to 48 (v0.4) and 27 (v0.5) ([Read mode summary](../DECISIONS.md#read-mode-member-2-2026-12-12)).

### Short and Detailed in Read mode

- **Problem.** The study's Read task asks for one fact, the expiry date (`study/materials.md`), but a page of instructions needs everything.
- **Decision.**
  - The same two-finger tap as in Describe mode.
  - **Short:** name, expiry or best-before date, price, dose or quantity, then warnings, in at most 40 words. Labelled values are copied exactly as printed ("Expiry: EXP-21 11 27"). Batch numbers and ingredient lists are left out.
  - **Detailed:** all readable text in reading order.
  - In Read mode the tap says "Short reading. Key facts only." or "Detailed reading. All the text."
- **Alternatives.** Always reading the whole label, as Read did before read-v0.2: slow when only the date is wanted. A separate "dates" mode: one more mode to remember. Asking by voice ("what's the expiry date?"): a stretch goal.
- **HCI principles.** Flexibility and efficiency of use (#7). Aesthetic and minimalist design (#8). Consistency (#4): the same gesture in both modes, and the wording names what the mode does. Match with the real world (#2): values are copied as printed, never reformatted.
- **Evidence.** In the v0.5 harness run, all 12 Short replies were within 40 words. r01 led with the name, and r08 led with the expiry date, leaving out the manufacturing codes. Tests: `format.read.test.ts`, `modes.test.ts`. Because Read now differs between the study conditions, Read task times depend on the condition ([Read mode → Study impact](../DECISIONS.md#read-mode-member-2-2026-12-12)).

### Errors, uncertainty and recovery

- **Problem.** A confidently wrong expiry date or dose is worse than no answer. The proposal requires that every failure is explained aloud and the app is never silent.
- **Decision.**
  - **Read only what is visible.** The Read prompt asks for exactly what is visible: digits copied one by one, "..." for anything unreadable, `[cut off]` where text runs off the photo, and nothing completed from knowledge of the brand. The app says "I think it says:" when the AI is unsure or the text has gaps. Cut-off text adds "Part of the text is cut off. Try moving the phone back."
  - **Photo problems.** On a dark or blurry photo the app gives the text it could read, then a caution. Advice alone, with the error cue, only when no text could be read.
  - **Spoken errors.** Every error code has its own spoken sentence: what happened, then what to do. A double-tap while waiting is answered with "Still working. Please wait."
- **Alternatives.** Hiding uncertainty: simpler, but a wrong date sounds as sure as a right one. Refusing to answer when unsure: loses text that is partly useful. Spoken percentages ("70% sure"): hard to act on by ear.
- **HCI principles.** Help users recognise, diagnose and recover from errors (#9). Error prevention (#5): don't present a guess as fact. Visibility of system status (#1). Match with the real world (#2): plain words ("I think") instead of numbers.
- **Evidence.**
  - read-v0.2 produced three invented texts with high confidence. In v0.5 nothing was completed on the cut-off photo, and the dark photo's price was read correctly, hedged. The v0.5 text has not yet been checked by hand.
  - Tests: `format.read.test.ts`, `format.test.ts`, `modes.test.ts`.
  - Heuristic findings 1–6 in `heuristic-evaluation.md` were fixed along the way.

### Timeouts and one automatic retry

- **Problem.** Waiting with no end is worse than a clear failure. Brief network drops and an overloaded Gemini do happen: two 503 replies in one harness run (18 December).
- **Decision.**
  - The app gives up after 6 s and says "This is taking longer than usual. Please try again."
  - Before that, one automatic retry after 400 ms on a network failure or a 5xx reply, inside the same 6 s. Never after a 4xx reply or the app's own timeout.
  - With less than 1 s left there is no retry, so the user hears the real error.
  - The thinking tick keeps going during the retry.
- **Alternatives.** No retry: one network drop means a failure. Several retries with growing pauses: longer waits and more of the shared quota. A longer cutoff with a "still working" announcement: the proposal's target (within 20 s in nearly all attempts), still open (heuristic finding 10).
- **HCI principles.** Visibility of system status (#1). Recovery from errors (#9) without effort from the user. The proposal's timing targets (6 s for at least 70% of attempts, 20 s for nearly all).
- **Evidence.**
  - `client.test.ts` covers: retry on 5xx and network errors, no retry on 4xx, malformed replies or timeouts, one retry only, `TIMEOUT` at exactly 6 s, and no retry when too little time is left. See [AI → One automatic retry](../DECISIONS.md#ai).
  - Latency: Member 1's Describe v0.2 harness had 20/60 short requests over 6 s. Read v0.5 Detailed had none over 6 s.

### Sound cues and haptics

- **Problem.** A blind user can't see a spinner, and a deaf-blind or hard-of-hearing user may miss a sound. Every change of state has to be perceivable.
- **Decision.**
  - **Cues:** six synthesised cues, each under 300 ms and quieter than speech: capture click, thinking tick every 0.65 s, two rising notes for success, a low falling buzz for errors, a single tone for a mode change, a chime for settings.
  - **Vibration:** matching patterns, Android only: capture 30 ms, success two short pulses, error two long pulses, mode change 80 ms, tick 10 ms.
  - **Captions:** captions show what is spoken.
  - **Settings:** cues and vibration can be turned off; speech has no mute, because it is the only output a blind user gets.
  - **Same cue, same meaning:** a photo problem gets the same error cue whether the phone or Gemini found it.
- **Alternatives.** Spoken status only ("Taking photo… Thinking…"): slower and wordy. Recorded sound files: loading time, and more to maintain. Musical earcons: harder to tell apart than a few simple tones.
- **HCI principles.** Visibility of system status (#1). Redundant channels (WCAG perceivable): sound, vibration and captions together. Consistency (#4): one cue per meaning. Minimal memory load: only six sounds.
- **Evidence.**
  - Tests: `cues.test.ts`, `haptics.test.ts`, `say.test.ts`.
  - Speech, cues and vibration were heard and felt on an Android phone ([Audio output](../DECISIONS.md#audio-output-member-2-2026-12-12)).
  - The success-before-advice problem was fixed (heuristic finding 2).
  - Whether people can tell the patterns apart is still to be checked in the pilot (cue tuning with Member 1).

## Member 3: Accessibility & personalisation

### Whole-screen gestures

- **Problem:** a blind user cannot find on-screen buttons; small targets also fail users with tremor.
- **Decision:** the whole screen is one touch target; actions are told apart by gesture type (double-tap, swipe direction, hold, two fingers), not by position. Generous thresholds; ambiguous input (e.g. diagonal swipe) does nothing and is logged.
- **Alternatives considered:** on-screen buttons (need sight to find); screen-reader gestures via TalkBack (conflict with our custom gestures, see DECISIONS.md); `@use-gesture/react` (no double-tap / multi-finger tap).
- **HCI principles:** Fitts's Law (target as large as possible), Nielsen #5 error prevention (no guessing), Nielsen #4 consistency (same gestures in every mode; in settings, swipe = move, double-tap = act, as on the main screen).
- **Evidence:** _pilot/study gesture logs: recognised vs unrecognised, by gesture (Day 5–7)._

### Settings for different abilities

- **Problem:** one fixed configuration cannot suit fully blind, low-vision, motor-impaired, hard-of-hearing and elderly users at once.
- **Decision:** a spoken, gesture-driven settings screen: speech rate, description length, single-tap mode, hold time, captions + size, high contrast, sound cues, vibration, replay tutorial. One option at a time ("name: value, 3 of 10"); every change is spoken, saved and applied immediately.
- **Alternatives considered:** a visual settings list (unusable without sight); fixed defaults only (excludes users at the edges).
- **HCI principles:** inclusive design / flexibility (Nielsen #7), recognition over recall (one option at a time, position spoken), immediate feedback (Norman).
- **Evidence:** _settings changed during the study, participant comments (Day 7)._

## Member 1: On-device image check (moved from M3 on 2026-11-23)

### On-device image check

- **Problem.** A covered lens or a very dark or blurry frame can leave the user waiting for an answer they cannot use.
- **Decision.** Check brightness and sharpness on the phone. When the frame is rejected, show a specific recovery message before upload.
- **Alternatives.** Relying on Gemini for every image issue would send more photos and delay advice. Gemini remains a fallback for issues that pass the local check.
- **HCI principles.** Error prevention and recovery. Feedback gives the user an action they can try right away, such as turning on a light or holding the phone steady.
- **Evidence.** Covering the rear lens on a phone produced `preCheck: too_dark` and the dark-frame caption with no API request. Capture succeeded after the lens was uncovered. The [blur thresholds](../DECISIONS.md#interaction) are provisional, and mild shake may pass the local check.

## Traceability: decision → principle → code

Where each decision lives, which principle it serves, and the evidence for it. Sections by Members 1 and 3 are linked, not repeated.

| Decision | Owner | HCI principles | Where in the code | `DECISIONS.md` | Evidence |
| --- | --- | --- | --- | --- | --- |
| Whole-screen gestures | M3 | Fitts's Law; #5 error prevention; #4 consistency; WCAG 2.5.8 | `src/input/gestureRecognizer.ts`, `src/input/gestures.ts`, `.surface` in `src/styles.css` | Interaction; Tech stack → Gestures | Recognizer unit tests; pilot gesture logs pending |
| Photo on demand | All | #3 user control; #1 visibility | `capture()` in `src/App.tsx`, `src/input/camera.ts` | Product → Input | Harness latency; 500 requests a day |
| Self-voicing, screen reader off | All | Consistency, minimal memory load; WCAG trade-off (4.1.2, 4.1.3) | `src/output/speech.ts`, `src/output/say.ts`, `aria-hidden` in `src/output/Captions.tsx` | Product → Screen readers; Audio output | Android phone check; heuristic issues 12–13 |
| Sound cues and haptics | M2 | #1 visibility; redundant channels (perceivable); #4 consistency | `src/output/cues.ts`, `src/output/haptics.ts`, `src/output/userGesture.ts` | Audio output | `cues.test.ts`, `haptics.test.ts`; Android phone check |
| Short vs detailed descriptions | M1 | #7 flexibility; #8 minimalist design | `api/_lib/prompts.describe.ts`, `src/ai/format.describe.ts` | AI | Describe v0.2 harness |
| Short and Detailed in Read | M2 | #7 flexibility; #8 minimalist design; #4 consistency | `api/_lib/prompts.read.ts`, `capWords()` in `src/ai/format.read.ts`, `DETAIL_LABELS` in `src/input/modes.ts` | Interaction → Read mode | v0.5 harness: Short at most 27 words; `format.read.test.ts`, `modes.test.ts` |
| Clock directions and distance | M1 | #2 match with the real world | `api/_lib/prompts.describe.ts`, `src/ai/format.describe.ts` | AI; Interaction | Sensible directions in 14/20 photos |
| Long text in chunks | M2 | #3 user control; #8 minimalist design; #6 recognition | `splitIntoChunks()` in `src/output/speech.ts`, `lineBreaksToPauses()` in `src/ai/format.read.ts` | Audio output; Read mode | `speech.test.ts`, `format.read.test.ts` |
| Read wording and hedging | M2 | #9 error recovery; #5 error prevention; #2 match | `src/ai/format.read.ts`, `api/_lib/prompts.read.ts` | Read mode (v0.2 to v0.5 findings) | Harness: invented text in v0.2, none found in v0.5 (hand check pending) |
| On-device image check | M1 | #5 error prevention; #9 recovery | `src/ai/imageCheck.ts`, `src/ai/imageMetrics.ts` | Interaction → On-device image check | Covered-lens phone check; `imageCheck.test.ts` |
| Error messages | M2 | #9 error recovery; #1 visibility | `formatError()` in `src/ai/format.read.ts`, camera messages in `src/input/camera.ts`, `BUSY_MESSAGE` in `src/input/modes.ts` | Audio output; AI | `format.test.ts`, `modes.test.ts`, `say.test.ts` |
| Timeouts and retry | M2 | #1 visibility; #9 recovery; proposal timing targets | `src/ai/client.ts`, `REQUEST_TIMEOUT_MS` in `shared/config.ts` | AI → timeout, one automatic retry | `client.test.ts`; harness latency |
| Privacy choices | All | Proposal ethics; informed consent; data minimisation | `api/describe.ts`, `api/_lib/log.ts`, `src/lib/sentry.ts`, `PHOTO_NOTICE` in `src/settings/onboarding.ts` | Privacy; Logging & debugging | `sentry.test.ts`, `onboarding.test.ts`; log check 2026-12-20; consent form |
| Spoken settings | M3 | #7 flexibility; #6 recognition (one option at a time) | `src/settings/settingsMenu.ts`, `src/settings/useSettingsMenu.ts` | Interaction → Settings screen | Settings tests; study settings use pending |
