# Sightline: A Voice-First Scene Description Assistant for Blind Users

Final Project Report

CS-337: HCI & Computer Graphics

Class BSCS-14C

Faculty of Computing

Instructor: Dr. Farzana Jabeen

**Group Members**

Rudaina Aamir – 509533

Aiman Ahmad – 522128

Maryam Riaz – 521875

Live app: https://sightline-steel-eight.vercel.app/

December 2026

<!-- pagebreak -->

## Contents

<!-- toc -->

1. Abstract
2. Introduction
3. Users
4. Requirements and Scope
5. Design
6. System Architecture and Implementation
7. Intelligence
8. Evaluation
9. Ethics and Privacy
10. Limitations and Future Work
11. Team Contributions
12. Conclusion
13. References
Appendix A: Gesture Reference
Appendix B: Spoken Messages

<!-- /toc -->

## 1. Abstract

Sightline is a self-voicing, mobile-first web application that describes indoor scenes and reads printed text aloud for blind and low-vision users, who double-tap anywhere on the screen instead of finding buttons. Describe mode names the most useful objects with clock-face directions, and Read mode reads labels, signs and pages, with a Short setting that gives only the key facts in at most 40 words. Each photo is checked on the phone for darkness and blur, sent through a serverless function to Google Gemini 3.5 Flash-Lite, returned as schema-validated JSON and spoken by the app with matching sound cues, vibration and captions. Uncertain readings are hedged, and every failure has a spoken recovery instruction.

We evaluated the design with a heuristic evaluation (20 findings, 9 fixed), a prompt test harness (Describe: 120 phone-photo replies, all valid; Read: four prompt versions on 12 photos in two lengths), a WCAG 2.2 review and 249 unit tests. No user study has been run; a complete study kit is prepared and presented as future work. The main open issues are slow replies from the model service, the need to turn the screen reader off, and long captions that do not fit on the screen.

## 2. Introduction

### 2.1 Problem

Many everyday tasks depend on sight: finding a mug on a table, checking the expiry date on a packet or a box of tablets, or reading a door sign. Help from family or a volunteer is not always available, and asking costs time, independence and privacy. The course project brief (project 12) asked for real-time scene understanding and audio description for visually impaired users. Sightline answers it with a phone web app that takes one photo when the user asks, sends it to a vision-language model and speaks a short, structured answer.

### 2.2 Existing tools and the gap

Volunteer video calls such as Be My Eyes [8] connect the user with a sighted volunteer who looks through the phone's camera; the answers are flexible, but the user must wait and show their home, medicines and documents to a stranger. Recognition apps such as Seeing AI [9], Envision [10] and Google Lookout [11] read text and describe scenes, and are operated through the screen reader by finding a mode or button and activating it. Our analytical comparison for the label-reading task (Section 3.4), based on the apps' published descriptions rather than measurements, points to four gaps that Sightline targets: a live text mode reads every line in view when the user only wants the date; the user must judge alone whether a reading is right; modes and buttons must be found with screen-reader gestures; and a human helper costs privacy.

### 2.3 Aims

1. Build a voice-first app that a blind user can operate without finding any on-screen target, with speech as the main output and sound, vibration and captions as redundant channels.
2. Offer two modes, Describe and Read, each with a Short and a Detailed length.
3. Make uncertainty and photo problems audible, each with an action the user can take.
4. Answer quickly: a median under 3 s, and the proposal's targets of an answer within 6 s in at least 70% of attempts and within 20 s in nearly all.
5. Apply HCI methods: personas, task analysis, heuristic evaluation, an accessibility review, a design rationale and a user-study design.

## 3. Users

### 3.1 Target users

The primary user is a fully blind adult, which forces an audio-first design. Four further groups are supported (Table 1). Use is assumed to be indoors and in English.

**Table 1.** User groups and design responses

| User group | Main needs | Design response |
| --- | --- | --- |
| Fully blind adults (primary) | Operate without sight; know the app's state | Whole-screen gestures; every state spoken and marked by a cue |
| Low vision | Large, high-contrast text | Large captions in two sizes; yellow-on-black theme |
| Hard of hearing, deaf-blind | Output that does not depend on sound | Captions of everything spoken; vibration (Android) |
| Motor impairments | Gestures that tolerate tremor and slow movement | Single-tap mode; adjustable hold time; generous thresholds |
| Older or cognitively impaired users | Low memory load; time to listen | Adjustable speech rate; short, consistent phrasing; spoken tutorial |

### 3.2 Personas

docs/hci/personas.md has one persona for each member's area (Table 2); motor impairments are covered through Table 1. All three are proto-personas with fictional quotes, built from the team's assumptions, the proposal and published accessibility knowledge rather than interviews, and still need checking with disabled users.

**Table 2.** Personas

| Persona | Abilities | Needs and frustrations | Design response |
| --- | --- | --- | --- |
| 1. Hamza Siddiqui, 31, bank call-centre officer | Blind from birth; daily TalkBack user | Find moved things alone; told what is there but not where | Clock direction and distance for each object; three objects in Short |
| 2. Shahnaz Qureshi, 66, retired teacher | Advanced glaucoma; TalkBack user | Expiry dates and doses alone; long readouts; unsure numbers | Key facts first; hedged wording; darkness check; photo notice |
| 3. Farhan Malik, 44, accounts clerk | Usher syndrome type 2: hearing aids, tunnel vision | Fast speech; beeps he cannot hear; dim rooms | Captions in two sizes; vibration; slower speech; cues can be turned off |

Each scenario includes a failure and its recovery: a dark meeting room for Hamza, a cut-off date for Shahnaz, and a silent wait for an answer after Farhan turns sound cues off.

### 3.3 Core tasks

The two core tasks, which are also the tasks of the planned user study, are **finding an object** (a mug or a stapler among four other objects, Describe mode) and **reading a label** (the expiry date on a medicine box or snack pack, Read mode); changing a setting is a supporting task. Each has a hierarchical task analysis (HTA) in docs/hci/task-analysis.md; Section 3.4 summarises the label-reading one.

The Describe analysis found that clock positions describe the photo rather than a real clock face (2 o'clock is the photo's edge, about 35° to the right) and that Short can leave the target out without saying so. The settings analysis (speech rate to 0.8 and sound cues off: ten gestures, each answered in speech) found that values only step upwards, so slowing down passes the faster rates, and that with cues off nothing marks the wait for an answer.

### 3.4 Task analysis: reading the expiry date on a food packet

The user starts in Describe mode, Short length, with the packet in their free hand. The plan is: get ready, switch to Read mode, optionally choose the length, take the photo and listen; if no clear date is heard, follow the spoken advice and retry (Table 3).

**Table 3.** Task steps, feedback, errors and recovery

| Step | User action | Feedback | Possible error and recovery |
| --- | --- | --- | --- |
| 1. Get ready | Turn TalkBack off; open Sightline | Silent until the first touch | TalkBack still on takes the gestures: turn it off with the volume keys |
| 2. Switch to Read | Swipe left or right | Mode tone, vibration, "Read mode" | Too short or diagonal: nothing happens; swipe again |
| 3. Choose length | Two-finger tap (optional) | "Short reading. Key facts only." | Fingers apart: counted as a double tap, which takes a photo |
| 4. Take the photo | Hold the packet 20–30 cm away; double-tap | Click, vibration, ticks | Dark or blurry: advice before upload; tap while waiting: "Still working. Please wait." |
| 5. Listen | None | Rising notes, pulses, then e.g. "On a biscuit packet: Expiry: 14 03 26. Price: Rs. 50. There is more text." | Date on another side: turn the packet; hedged or cut off: retake |
| 6. Repeat or stop | Press and hold; swipe down | Last answer again; speech stops | Released too early counts as a tap: hold longer |

The app names the mode on every swipe because the user must know it before the double-tap. Short is enough for a date because the Read prompt puts the expiry date right after the product name, and "I think it says" or "cut off" mean "check again". Table 4 compares the success path with existing approaches.

**Table 4.** Analytical comparison for the label-reading task

| Aspect | Sightline (Read, Short) | Live text mode (Seeing AI, Lookout) | Volunteer call (Be My Eyes) |
| --- | --- | --- | --- |
| Reach the mode | One swipe; mode spoken | Find it with screen-reader swipes, then double-tap | Start a call; wait for a volunteer |
| What the user hears | At most 40 words, date near the start | Every line in view | The volunteer's answer |
| Knowing if it is wrong | "I think it says", "cut off" | The user has to judge | Ask the volunteer |
| Memory load | Six whole-screen gestures; mode spoken | Screen-reader gestures and the app's layout | Low, but depends on another person |
| Privacy | One photo to Gemini, not kept by Sightline | Depends on the app | A stranger sees the home |

The analysis also exposed problems that fed the heuristic evaluation: the silent first launch and the need to turn TalkBack off (findings 12 and 13 in Section 8.1), "There is more text" without saying how to hear it (finding 16), and long captions that are cut off (finding 11).

## 4. Requirements and Scope

### 4.1 Features

All of the following are implemented: capture on demand with a double-tap anywhere; Describe mode (a summary and up to three or six objects with clock direction and distance); Read mode (Short key facts in at most 40 words, or Detailed full text); gestures to change mode and length, repeat and stop; an on-device check for dark and blurry photos; a spoken sentence for every error and one automatic retry; speech, six sound cues, vibration and captions; ten spoken settings; an interactive tutorial with a privacy notice; in-app study sessions with JSON export; and structured logging with optional Sentry reporting. A real study export and Sentry reporting have not yet been tested end to end.

### 4.2 Success targets

**Table 5.** Success targets and status in December 2026

| Target | Source | Status |
| --- | --- | --- |
| Median answer under 3 s | Decisions log | Met in pooled runs: Describe 2.80 s (Short), 2.29 s (Detailed); Read v0.5 Detailed 2.1 s |
| Answer within 6 s in at least 70% of attempts | Proposal | Partly met: Describe 67% (Short), 75% (Detailed); Read v0.5 Detailed 12/12 |
| Answer within 20 s in nearly all attempts, with a spoken status | Proposal | Not met: the app gives up at 6 s (finding 10) |
| Every failure explained aloud | Proposal | Met for errors and busy taps; first launch and missed gestures silent (findings 12, 14) |
| Short Read at most 40 words | Decisions log | Met: longest v0.5 Short reply 27 words; enforced in code |
| SUS score above 68 | Study kit | Not measured: no user study run |
| No photos stored; no images, keys or read-out text in logs | Decisions log | Met: log calls checked 20 December 2026 |

### 4.3 Constraints and scope

The project had three members and a seven-day plan. Gemini's free tier allows 15 requests per minute, 250,000 tokens per minute and 500 requests per day per Google Cloud project, shared by the whole team. Browsers allow speech and Web Audio only after a user gesture, iOS browsers have no Vibration API, and screen readers capture custom gestures. Every answer needs a network connection, and photos are limited to 768 px on the longer side (JPEG quality 0.7).

Sightline is not a safety or navigation aid. Out of scope are voice questions (Ask mode) and automatic description when the scene changes (Auto-describe), both stretch goals; live video; outdoor use; languages other than English, including Urdu; spatial audio; obstacle detection; screen-reader integration; native apps; and offline use.

## 5. Design

### 5.1 Interaction model and gestures

Sightline follows a "one tap, one answer" model. The whole screen is a single touch target, and actions are told apart by the type of gesture, not by position (Table 6). A new gesture interrupts speech. The app voices itself through the Web Speech API with the screen reader turned off, because TalkBack and VoiceOver would otherwise consume the custom gestures.

**Table 6.** Main-screen gestures and feedback

| Gesture | Action | Feedback |
| --- | --- | --- |
| Double-tap anywhere (single tap in single-tap mode) | Take a photo and describe or read it | Click and vibration; ticks while waiting; chime or buzz; spoken answer |
| Double-tap while waiting | None; the running request continues | Tick vibration and "Still working. Please wait." |
| Swipe left or right | Previous or next mode | Mode tone, vibration, "Describe mode" or "Read mode" |
| Two-finger tap | Toggle Short and Detailed | "Short descriptions" in Describe; "Short reading. Key facts only." in Read (and the Detailed equivalents) |
| Long-press (0.6 s by default) | Repeat the last message | The last message again |
| Swipe down | Stop speaking | Speech stops |
| Swipe up | Open settings | Settings chime and spoken instructions |
| Three-finger long-press | Export logs (team only) | None |

Our own pointer-event recognizer handles the gestures, because @use-gesture/react has no double-tap, two-finger tap or three-finger long-press; thresholds are generous (Appendix A), and ambiguous input such as a diagonal swipe does nothing.

### 5.2 Audio cues, haptics and captions

**Table 7.** Sound cues and vibration patterns

| Event | Sound cue | Vibration (Android) |
| --- | --- | --- |
| Photo taken | Short high click (2000 Hz) | 30 ms |
| Waiting | Soft tick every 0.65 s | None |
| Answer ready | Two rising notes (660 Hz, 990 Hz) | Two short pulses |
| Problem or error | Low falling buzz (392 Hz to 196 Hz) | Two long pulses |
| Mode changed | Single mid tone (520 Hz) | 80 ms |
| Settings opened or closed | Two-note chime | None |

Cues are synthesised with the Web Audio API, last under 300 ms and are quieter than speech, which waits for a playing cue to end. A photo problem plays the same error cue whether the phone or Gemini found it. Cues and vibration can be turned off, but speech cannot, because it is a blind user's only output. Long text is spoken in sentences of at most 150 characters, because Chrome stops a single utterance after about 15 s. Everything spoken also appears as a large yellow-on-black caption, hidden from screen readers so nothing is read twice and forced on if the browser cannot speak.

### 5.3 Onboarding and settings

Because browsers allow speech only after a touch, the first screen shows "Tap anywhere to start the tutorial." The spoken welcome includes the privacy and bystander notice: "Photos are sent to Google Gemini to be described, and Sightline does not keep them. Please don't point the camera at other people." The tutorial then teaches one gesture per step (capture, mode, repeat, length, settings, stop); a wrong gesture is named and the step repeats. Swipe down skips the tutorial, and it can be replayed from settings. The settings screen offers ten options one at a time, spoken as "name: value, position": speech rate (default 1.1), description length, single-tap mode, hold time, captions, caption size, high contrast, sound cues, vibration and replay tutorial. Every change is spoken, saved and applied at once.

### 5.4 Describe and Read modes, Short and Detailed

**Describe** gives a one-sentence summary that starts with the place or main thing, then the objects most useful for finding things or moving safely. Each object has a clock position relative to the camera, limited to 10, 11, 12, 1 and 2 o'clock because a phone camera sees only about 70 degrees, and a distance. The app says "ahead" for 12 o'clock and "I think this is…" when the model reports low confidence. Short allows a 10-word summary and three objects; Detailed an 18-word summary and six.

**Read** starts with what the text is on ("On a cereal box: Honey Oat Crunch."), then reads the text, with printed line breaks spoken as pauses. The model must read only what is visible, copy letters and digits exactly, write "..." for unreadable parts, mark text that runs off the photo with [cut off] and never complete a word from knowledge of the brand. The app says "I think it says:" when the model is unsure or the text has gaps, and adds the cut-off advice when needed. Short gives at most 40 words in a fixed order (name, expiry date, price, dose or quantity, warnings), copies values exactly as printed (for example "Expiry: EXP-21 11 27") and omits batch numbers, barcodes and ingredients; the app also enforces the cap and adds "There is more text." Detailed reads all text in reading order. The two-finger tap announces the length in each mode's own words and is disabled in study sessions, where the operator sets the condition.

### 5.5 HCI principles applied

**Nielsen's heuristics [1].** Every stage has a cue and vibration, and mode and length are spoken on every change (1, visibility of system status). Clock positions, a plain "I think" and values read as printed match the user's world (2). Photos are taken only on demand, and gestures interrupt, stop or repeat speech (3, user control). The same gestures work in both modes and in settings, with one cue per meaning (4, consistency). The image check, ignored ambiguous gestures and the Read prompt's ban on completing text prevent errors (5). State is spoken rather than remembered, and settings come one at a time (6, recognition). Two lengths, single-tap mode, hold time and speech rate add flexibility (7). Key facts come first and Short Read is capped at 40 words (8). Every error has a spoken recovery action (9), and the tutorial can be replayed at any time (10).

**Fitts's Law [4].** The whole screen is the target, so no aiming is needed, and gestures are relative (direction, number of fingers), so they work wherever the hand lands.

**Consistency and memory load [5].** Six main gestures and six cues, state always spoken, answers repeatable on demand, and immediate feedback for every action.

**WCAG POUR [3].** Perceivable: speech, sound, vibration and captions carry the same information. Operable: a whole-screen target and adjustable timing. Understandable: consistent phrasing and errors that say what to do. Robust: standard web APIs, with the self-voicing trade-off discussed in Section 8.3.

### 5.6 Design rationale and traceability

The design rationale (docs/hci/design-rationale.md) records the problem, decision, alternatives, principle and evidence for each feature. Its key points:

- **Photo on demand, not live video:** a running commentary competes with room sounds, drains the battery and would use the team's 500 daily requests within minutes.
- **Self-voicing, not screen-reader integration:** screen readers take over touch, so whole-screen gestures would never reach the app; the cost is that the screen reader must be turned off.
- **Privacy:** photos are not stored and logs hold no images, keys or read-out text; on-device text recognition was rejected because it cannot describe scenes and is weaker on dark or curved labels.
- **Hedging, not hiding or refusing:** hiding makes a wrong date sound as sure as a right one, refusing loses useful partial text, and spoken percentages are hard to act on.
- **Other rejected alternatives:** a separate "dates" mode (one more mode to remember), no retry or several retries (failure on one network drop, or longer waits and more quota), and spoken status, recorded sounds or musical earcons instead of six short tones.

Table 8 traces each decision to its principles, code and evidence (M1 to M3 are the members in Section 11; numbers are Nielsen's heuristics).

**Table 8.** Traceability: decision, principle, code and evidence

| Decision | Owner | Principles | Where in the code | Evidence |
| --- | --- | --- | --- | --- |
| Whole-screen gestures | M3 | Fitts; 5; 4 | gestureRecognizer.ts | Unit tests; pilot logs pending |
| Photo on demand | All | 3; 1 | App.tsx, camera.ts | Harness latency; quota |
| Self-voicing | All | Memory load; WCAG trade-off | speech.ts, Captions.tsx | Android check; findings 12–13 |
| Cues and haptics | M2 | 1; 4; redundancy | cues.ts, haptics.ts | Unit tests; Android check |
| Describe lengths | M1 | 7; 8 | prompts.describe.ts | Describe harness |
| Read lengths | M2 | 7; 8; 4 | prompts.read.ts, modes.ts | Short at most 27 words (v0.5) |
| Clock directions | M1 | 2 | prompts.describe.ts | 14 of 20 photos sensible |
| Long text in chunks | M2 | 3; 8; 6 | speech.ts, format.read.ts | speech.test.ts |
| Read hedging | M2 | 9; 5; 2 | format.read.ts | v0.2 invented text; none in v0.5 |
| Image check | M1 | 5; 9 | imageCheck.ts | Covered-lens phone check |
| Error messages | M2 | 9; 1 | format.read.ts, camera.ts | format.test.ts, say.test.ts |
| Timeouts and retry | M2 | 1; 9 | client.ts, shared/config.ts | client.test.ts |
| Privacy choices | All | Consent; data minimisation | describe.ts, sentry.ts, onboarding.ts | Log check; sentry.test.ts |
| Spoken settings | M3 | 7; 6 | settingsMenu.ts | Settings tests |

## 6. System Architecture and Implementation

### 6.1 Overview

Sightline has three parts: a React web app on the phone, a serverless function on Vercel and Google's Gemini model (Table 9). A web app was chosen over a native app because one codebase serves Android, iOS and laptops through a shareable link. The contract between app and function lives in one shared folder, so both sides validate the same schemas.

In one tap, the recognizer detects a double-tap and the capture cue plays. The frame is checked on the phone for darkness and blur; a bad frame gets spoken advice and is never uploaded. A good frame is resized to at most 768 px, encoded as JPEG and sent with the mode, length and a request ID to POST /api/describe, with a 6 s limit. The function validates the request, builds the versioned prompt, calls Gemini with a JSON schema, validates the reply and returns it with timings. The client validates it again, builds the sentence, plays the success or error cue and speaks it with captions.

**Table 9.** System components

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | Vite 8, React 19, TypeScript | Gestures, camera, image check, speech, cues, haptics, captions, settings, tutorial, study logging |
| Backend | Vercel serverless functions (Node.js) | POST /api/describe; GET /api/health; keeps the API key secret |
| Model | Gemini 3.5 Flash-Lite (@google/genai) | Structured scene description and text reading |
| Contracts | zod schemas in shared/ | The same validation on both sides of the API |
| Quality and hosting | Vitest, ESLint, GitHub Actions; Vercel | Checks and a preview deployment for every pull request |

### 6.2 Backend, Gemini integration and schema validation

The function keeps the API key on the server. It rejects invalid requests (HTTP 400) and oversized images (413), maps a Gemini quota error to RATE_LIMITED (429) and other model failures to MODEL_ERROR (502), and has a mock mode with canned replies for development without quota. The model (gemini-3.5-flash-lite) is set in an environment variable, and the prompt version (Describe v0.2, Read v0.5) is returned in a response header. For Read, the function puts imageIssue first in the schema so the model judges the photo before writing the text, uses temperature 0 and drops any objects.

The zod contract (shared/schemas.ts) defines a reply with a summary; objects, each with a name, a clock direction from 1 to 12, a distance and a confidence; the text; an overall confidence; an imageIssue (too dark, blurry, nothing visible or no text found); and timings. The JSON schema sent to Gemini is generated from the same zod schema, so the two cannot drift apart. The server validates Gemini's output, the client validates it again, and a malformed reply becomes MODEL_ERROR. Our code, not the model, builds the spoken sentence, which keeps the phrasing consistent and testable.

### 6.3 On-device image check, timeouts and retry

A frame is too dark when its mean luma is below 10 and its 95th-percentile luma below 24, and blurry when its mean luma is at least 30 and the variance of its Laplacian is below 27. These thresholds are provisional, set from 24 test photos, and Gemini's imageIssue is the backstop for mild hand shake. In a phone test, covering the lens produced the too-dark advice with no API request.

The client gives up after 6 s and says "This is taking longer than usual. Please try again." Within that limit it makes one automatic retry, 400 ms after a network failure or a 5xx reply, with the same request ID. It never retries after a 4xx reply, a malformed reply or its own timeout, and skips the retry if less than 1 s would remain, so the user never waits longer than before. Fourteen unit tests cover these rules.

### 6.4 Logging, monitoring and testing

Every capture gets a request ID logged on both sides, so one tap can be traced from the phone to the server. The client logger writes structured JSON, keeps the last 500 events and shows them with ?debug=1. Sentry receives crashes and error-level events, without screenshots or replay, and only if a DSN is configured. On 20 December 2026 the project had 249 unit tests in 21 Vitest files, all passing, covering gestures, camera errors, both formatters, the API handler, timeout and retry, speech, cues, haptics, the tutorial, settings, study logging and Sentry. GitHub Actions runs typecheck, lint, tests and a build on every pull request, and a test bench (/dev.html) has buttons for every member's functions.

## 7. Intelligence

Sightline's intelligence is **adaptive**: its output adapts to what the camera sees, to the model's reported confidence and to the chosen mode and length, so one gesture can produce a description, a reading, a hedged reading, photo advice or a recovery instruction. Its extent:

- **Pre-trained model.** Recognition and reading are done by Gemini 3.5 Flash-Lite, a pre-trained vision-language model. We did not train or fine-tune a model; our work lies in the prompts, the output structure and the app's handling of it.
- **Prompt design and structured output.** Two versioned prompts share a common core ("You are the eyes of a blind person holding a phone camera indoors. Return ONLY JSON matching the given schema."). The model returns schema-checked data rather than prose, and the Read prompt was refined over four harness runs (Section 8.2).
- **Hedging, image-quality advice and safeguards.** Low confidence, gaps or [cut off] become "I think…"; dark and blurry photos are caught on the phone or by the model, each problem mapping to one action; and the app itself caps Short Read at 40 words and removes the model's markers in any spelling.
- **No user profiling.** Sightline stores no photos, builds no user model and does not learn from behaviour; personalisation is through settings the user chooses, kept only on the phone.

## 8. Evaluation

We evaluated Sightline with a heuristic evaluation, a technical evaluation with a prompt test harness, and an accessibility review. **No user study was run.** The study kit is complete (Section 8.4), but no sessions took place, so this report presents no task times, success rates, SUS scores or participant comments.

### 8.1 Heuristic evaluation

Member 2 carried out an expert review of the whole app against Nielsen's ten heuristics [1], rating each problem from 0 (not a problem) to 4 (catastrophe) [2]. The review used the code, the test bench, the harness results and the recorded phone checks; no participants were involved. Problems fixed during development are included and rated as before the fix. Member 1's and Member 3's planned independent evaluations are not yet in the repository, so the findings come from one evaluator (Tables 10 and 11).

**Table 10.** Heuristic findings

| # | Problem | Heuristic | Sev. | Status |
| --- | --- | --- | --- | --- |
| 1 | Double-tap during a capture was silent | 1 Visibility | 3 | Fixed |
| 2 | Success chime played before photo advice | 4 Consistency | 2 | Fixed |
| 3 | No output without speech and captions | 9 Recovery | 3 | Fixed |
| 4 | Read invented text with high confidence | 5 Error prevention | 4 | Fixed |
| 5 | Short Read read the whole label | 8 Minimalism | 3 | Fixed |
| 6 | Dark or blurry flag differed by length | 4 Consistency | 2 | Fixed |
| 7 | No retry after a network or 503 error | 9 Recovery | 2 | Fixed |
| 8 | Read-mode tap said "Short descriptions" | 4 Consistency | 1 | Fixed |
| 9 | No bystander or privacy notice | 10 Help (ethics) | 2 | Fixed |
| 10 | Nothing said while waiting; gives up at 6 s | 1 Visibility | 3 | Open |
| 11 | Long captions cut off at the top | 1 Visibility | 3 | Open |
| 12 | Silent first launch; nothing for screen readers | 1 Visibility; 10 Help | 3 | Open |
| 13 | TalkBack must be turned off | 3 User control | 3 | Open (accepted) |
| 14 | Hidden gestures; missed gestures silent | 6 Recognition | 2 | Open |
| 15 | Stop gesture also skips the tutorial | 3 User control | 2 | Open |
| 16 | "There is more text" without how to hear it | 6 Recognition | 2 | Open |
| 17 | Cannot cancel a running capture | 3 User control | 1 | Open |
| 18 | No keyboard or single-pointer alternative | 7 Flexibility | 2 | Open |
| 19 | No vibration on iPhone | 1 Visibility | 2 | Open (platform) |
| 20 | Generic "something went wrong" message | 9 Recovery | 1 | Open |

**Table 11.** Findings by severity

| Severity | Fixed | Open | Total |
| --- | --- | --- | --- |
| 4 Catastrophe | 1 | 0 | 1 |
| 3 Major | 3 | 4 | 7 |
| 2 Minor | 4 | 5 | 9 |
| 1 Cosmetic | 1 | 2 | 3 |
| Total | 9 | 11 | 20 |

Visibility of system status had the most findings (five, one fixed); it and recognition rather than recall were the hardest heuristics to apply where every state must be spoken or felt. The only catastrophic finding was fixed through the Read prompt work. The top recommendations are to say "Still working" at about 5 s and wait longer (10), provide a first screen a blind user can hear (12, 13), make captions keep up with speech (11), name the gesture after "There is more text" (16), and give a hint after missed gestures and a confirmation before skipping the tutorial (14, 15).

### 8.2 Technical evaluation with the prompt harness

The harness sends each test photo, resized like the app, to the deployed endpoint, checks every reply and records the total time seen from the test computer (about 0.7 s of it network and Vercel), waiting even for replies the app would abandon at 6 s. Quality is checked by hand against the photos, which contain no faces or private documents.

**Describe mode.** Prompts v0.1 and v0.2 were run on internet photos and v0.2 on 20 phone photos, three runs per length (Table 12). v0.2 limited directions to 10–2 o'clock (in v0.1 about 21 of 90 objects used 9, 3 or 7 o'clock; in v0.2 none of 58 did) and stopped summaries addressing the user as "you". A hand review found sensible directions in 14 of 20 photos and consistent summaries across lengths in 19 of 20. The model did not flag every dark or blurry photo, confirming the need for the on-device check.

**Table 12.** Describe harness results

| Prompt | Photos | Length | Valid | Median | p90 | Over 6 s |
| --- | --- | --- | --- | --- | --- | --- |
| v0.1 | 17 internet, 1 run | Short | 17/17 | 2.49 s | 4.96 s | Not measured |
| v0.1 | 17 internet, 1 run | Detailed | 16/17 | 3.88 s | 5.24 s | Not measured |
| v0.2 | 20 internet, 1 run | Short | 20/20 | 3.65 s | 4.58 s | Not measured |
| v0.2 | 20 internet, 1 run | Detailed | 20/20 | 3.19 s | 4.47 s | Not measured |
| v0.2 | 20 phone, 3 runs | Short | 60/60 | 2.80 s | 8.87 s | 20/60 (33%) |
| v0.2 | 20 phone, 3 runs | Detailed | 60/60 | 2.29 s | 9.72 s | 15/60 (25%) |

**Read mode: prompt evolution.** Read was tuned on 12 photos (food labels, a medicine box, a sign, a printed page, a screen, a cut-off label, small print, a curved bottle, a blank wall, a dim label and a blurry label), one run per version in both lengths (24 replies). **v0.2** introduced Short and Detailed for Read; checked by hand, its text was correct in 8 of 12 Short and 7 of 12 Detailed replies, and three replies invented text with high confidence: a completed cut-off brand name, "SINCE 1838" where only "SINCE 1" was visible, and "Rs. 35/-" on a Rs. 99 packet. **v0.3** added copying rules (only what is visible, digits one by one, "..." for unreadable text, no completed words), an empty objects list and the Short limit and order; the server began dropping objects, temperature was set to 0 and the app began enforcing the 40-word cap. **v0.4** moved the length rule to the top and added one worked Short example. **v0.5** kept the text but asked Gemini to write imageIssue before the text (Table 13).

**Table 13.** Read prompt versions v0.2 to v0.5 (one run of 24 replies each)

| Check | v0.2 | v0.3 | v0.4 | v0.5 |
| --- | --- | --- | --- | --- |
| Valid replies | 15/24 | 24/24 | 23/24 | 24/24 |
| Cut-off brand name | Completed, sure | Not completed | Short completed, hedged | Not completed |
| Dim-label price, Detailed (packet says Rs. 99) | Rs. 35, sure | Rs. 90, hedged | Rs. 70, hedged | Rs. 99, hedged |
| Same dark or blurry flag in both lengths | No | No | No | Yes, all 12 |
| Longest Short reply | 139 words | 142 words | 48 words | 27 words |
| Short leads with name or expiry | No | No | Only on the prompt's example | Yes |

By v0.5 the main failures of v0.2 were no longer observed (Table 13), and a Short reply for a photo other than the prompt's example also led with the expiry date. These are observations, not measured accuracy: only v0.2 was checked by hand, each version was run once, and a hand check of the v0.5 replies is still open.

**Latency against the 6 s target.** The 3 s median target was met in most runs; the slow tail was the problem. A quarter to a third of Describe requests took over 6 s (Table 12), up to 16 s. Slow requests spent 7–8 s inside Gemini, and every photo that was slow once was fast in another run, so the delay came from the model service, most likely free-tier load. Read v0.3 was slow in the same way (7 of 24 over 6 s). Read v0.4 had medians of 1.9 s (Short) and 2.0 s (Detailed), and Read v0.5 Detailed a median of 2.1 s and a p90 of 3.2 s, with nothing over 6 s in either. The v0.5 Short run (median 5.9 s, 5 of 12 over 6 s) fell on an evening when Gemini also returned 503 errors; two later reruns took 3.0 s and 2.5 s. Table 5 compares these results with the proposal's targets.

### 8.3 Accessibility review

Member 2 checked the WCAG 2.2 criteria most relevant to a non-visual interface [3] (Table 14). Because Sightline deliberately replaces the screen reader, some criteria fail by design; they are listed so the trade-off is visible.

**Table 14.** WCAG 2.2 review

| Criterion | Level | Result | Notes |
| --- | --- | --- | --- |
| 1.3.3 Sensory characteristics | A | Pass | Instructions never rely on position ("double tap anywhere") |
| 1.4.2 Audio control | A | Pass | Swipe down stops speech; cues under 300 ms |
| 1.4.4 Resize text; 1.4.10 Reflow | AA | Fail | Two caption sizes, but long captions are cut off |
| 2.1.1 Keyboard | A | Fail | Gestures only |
| 2.2.1 Timing adjustable | A | Partial | Hold time and single-tap mode adjustable; double-tap interval fixed |
| 2.5.1 Pointer gestures | A | Fail | Mode switch and stop need a swipe |
| 2.5.8 Target size (minimum) | AA | Pass | The whole screen is the target |
| 3.2.6 Consistent help | A | Pass, weak | Tutorial always in the same place in settings, but hard to reach |
| 3.3.1 Error identification | A | Pass | Every error has a spoken sentence with an action |
| 4.1.2 Name, role, value | A | Fail (accepted) | With a screen reader on, the app exposes nothing |
| 4.1.3 Status messages | AA | Fail (accepted) | Status is spoken and captioned, not exposed through aria-live |

In Member 1's phone smoke test the tutorial and live captions worked in both modes and the covered-lens check stopped before the API call; Member 2 heard and felt speech, cues and vibration on an Android phone. No iPhone check is recorded, and the caption overflow still needs a phone check. Member 3's audit in docs/hci/heuristic-evaluation.md covers 27 WCAG 2.2 A and AA criteria: 16 pass, including contrast (at least 12.1:1 for all text) and target size; 4 are partial (the installed app's portrait lock, the camera preview, swipe down's three meanings and fixed gesture timings); and 7 fail, those in Table 14 plus 1.3.1, accepted like 4.1.2.

### 8.4 User study: prepared, not run

The kit in the study folder is ready for a pilot: a within-subjects comparison of Short and Detailed with six blindfolded sighted participants (plus two pilots), about 25 minutes each, with counterbalanced condition order and object sets, on the two core tasks of Section 3.3 (3-minute limit for finding). The app logs task time, success, gesture errors, repeats and time to answer in a JSON export; participants complete the System Usability Scale after each condition [6] and three interview questions. The script, consent form, recruitment plan and an analysis script tested on synthetic sessions are complete. Blindfolded sighted people are not blind users, friends may rate kindly, and six participants show trends, not statistical results.

## 9. Ethics and Privacy

- **Data flow.** Each photo goes through our function to Google Gemini and is not stored by Sightline; the API key stays on the server, and unusable frames are never uploaded.
- **Third-party use.** On Gemini's free tier, Google may use submitted data to improve its products; the consent form says so and asks participants not to photograph faces, screens or documents.
- **Bystanders.** The tutorial's welcome, spoken before the skip hint, says that photos go to Google Gemini and are not kept, and asks users not to point the camera at people.
- **Logging.** Logs carry codes, lengths, counts and timings only, never images, keys or read-out text; Sentry has no replay or screenshots and needs a DSN.
- **Participants.** The planned study is voluntary and limited to adults, who stay seated with a spotter and can stop at any time; data is kept under a participant number, never with names, and deleted when the course ends or on request.
- **Harm from wrong answers.** A confidently wrong expiry date or dose could cause harm, so invented text was rated catastrophic and unsure readings are hedged; Sightline is not a safety or navigation aid.
- **Representation.** Proto-personas and sighted participants do not replace involving blind and low-vision people (future work, item 1).

## 10. Limitations and Future Work

### 10.1 Limitations

- **No user study:** usability claims rest on expert review, task analysis and technical tests.
- **Representativeness:** the three personas and task analyses rest on assumptions and are unvalidated; participants are sighted; the heuristic evaluation had one evaluator.
- **Technical evidence:** one harness run per Read version, v0.3 to v0.5 not checked by hand, variable Gemini speed, and image-check thresholds based on 24 photos.
- **Latency and interface:** a quarter to a third of Describe requests exceeded 6 s, and 11 heuristic findings remain open.
- **Scope and operations:** indoor use and English only, a network connection for every answer, Sentry untested with a DSN, and cues not tuned with users.

### 10.2 Future work

1. **User study with blind participants:** run the prepared pilot and study, then repeat it with blind and low-vision users to validate the personas and the Read wording.
2. **Open heuristic findings:** the Section 8.1 recommendations, then a keyboard alternative and a cancel gesture.
3. **Urdu:** Urdu prompts, wording and voices, tested with Urdu speakers.
4. **Live video guidance:** Auto-describe on scene changes, weighed against quota, battery and noise.
5. **Follow-up questions:** an Ask mode for voice questions such as "where's the door?".
6. **iPhone vibration:** would need a native app, as iOS browsers lack the Vibration API.
7. **Engineering:** a hand check of the v0.5 Read text, a clean Short latency run, a Sentry test with a DSN, cue tuning, a backup API key and a test of a paid tier.

## 11. Team Contributions

The core loop (camera, Gemini call and speech) was pair-programmed first, each member typing one session while the other two reviewed. Each member then owned one feature end to end, one core piece, one engineering area and one HCI lead area.

**Member 1, Rudaina Aamir (509533): Describe mode and study analysis.** Typed the Gemini session, built and looked after the backend, and deployed the app on Vercel. Owned Describe mode end to end: the capture handler, two-finger tap, prompt with clock directions and wording. Built the on-device image check, collected the 20 harness photos, ran the Describe harness with timings, and wrote the study analysis script. HCI lead area: user-study execution and analysis.

**Member 2, Aiman Ahmad (522128): Read mode, audio feedback and heuristic evaluation.** Typed the speech session and looked after the speech and sound engine. Owned Read mode end to end: mode-switch and stop handlers, the Read prompt (v0.2 to v0.5), hedged wording with the 40-word cap, and long text in chunks. Built the cues and vibration patterns, spoken error messages, automatic retry, logging and Sentry. HCI lead area: heuristic evaluation and design rationale; also wrote Persona 2 and the label-reading task analysis.

**Member 3, Maryam Riaz (521875): Accessibility, personalisation and study design.** Typed the camera session and looked after the camera and gesture engine. Built the gesture recognizer, spoken settings, single-tap mode, long-press repeat, captions, the high-contrast theme, the spoken tutorial and study logging with in-app sessions, and kept the CI and pull-request template. HCI lead area: user-study design and ethics (protocol, consent form, session script, counterbalancing, materials, SUS and interview sheets, recruitment plan).

## 12. Conclusion

Sightline shows that a phone web app can give blind and low-vision users on-demand scene descriptions and text readings through a voice-first interface with no targets to find, with each design choice traced to HCI principles and to the code. Refining the Read prompt from v0.2 to v0.5 removed the most serious problem found, confident invented text, and 9 of 20 heuristic findings were fixed, including the only catastrophic one. The main weaknesses are slow replies on the free tier, the screen-reader trade-off and, above all, the absence of evidence from users, so running the prepared study and then involving blind participants is the essential next step.

## 13. References

[1] J. Nielsen, "Enhancing the explanatory power of usability heuristics," in Proceedings of the SIGCHI Conference on Human Factors in Computing Systems (CHI '94), ACM, 1994, pp. 152–158.

[2] J. Nielsen, "Severity ratings for usability problems," Nielsen Norman Group, 1994.

[3] W3C, "Web Content Accessibility Guidelines (WCAG) 2.2," W3C Recommendation, 5 October 2023. https://www.w3.org/TR/WCAG22/

[4] P. M. Fitts, "The information capacity of the human motor system in controlling the amplitude of movement," Journal of Experimental Psychology, vol. 47, no. 6, pp. 381–391, 1954.

[5] D. A. Norman, The Design of Everyday Things, revised and expanded edition. New York: Basic Books, 2013.

[6] J. Brooke, "SUS: A 'quick and dirty' usability scale," in Usability Evaluation in Industry, P. W. Jordan, B. Thomas, B. A. Weerdmeester and I. L. McClelland, Eds. London: Taylor & Francis, 1996, pp. 189–194.

[7] Google, "Gemini API documentation." https://ai.google.dev/gemini-api/docs

[8] Be My Eyes. https://www.bemyeyes.com/

[9] Microsoft, Seeing AI. https://www.seeingai.com/

[10] Envision. https://www.letsenvision.com/

[11] Google, Lookout (Android app).

[12] Sightline team, project repository documentation: README.md, docs/DECISIONS.md, docs/WORK_SPLIT.md, docs/hci/, study/ and the prompt-harness results, 2026.

## Appendix A: Gesture Reference

Table 6 lists what each gesture does; Table A1 gives the recognizer's thresholds.

**Table A1.** How gestures are recognised

| Gesture | How it is recognised |
| --- | --- |
| Tap (single-tap mode only) | Finger down for at most 400 ms, moving at most 30 px |
| Double-tap | Two taps within 0.5 s |
| Swipe (left, right, up or down) | At least 60 px within 1.2 s, and at least 1.5 times further along its main direction than across |
| Long-press | One finger held for the hold time (0.6 s by default, adjustable in settings) |
| Two-finger tap | A tap with two fingers at the same time |
| Three-finger long-press | Three fingers held for 1.5 s |
| Diagonal or unclear input | Not recognised: nothing happens, and it is logged as unrecognised |

**Table A2.** Settings screen and tutorial

| Screen | Gesture | Action |
| --- | --- | --- |
| Settings | Swipe right or left | Next or previous option (wraps around) |
| Settings | Double-tap (tap in single-tap mode) | Change the current option |
| Settings | Long-press | Repeat the current option |
| Settings | Swipe down or up | Close settings |
| Tutorial | The gesture the step asks for | Success cue, then the next step |
| Tutorial | Any other gesture | Error cue; the gesture is named and the step repeats |
| Tutorial | Swipe down | Skip the tutorial (also completes the last step) |

## Appendix B: Spoken Messages

Messages that replace an answer play the error cue; notes and hedges added to an answer play the success cue; the busy message comes with a tick vibration.

**Table B1.** Errors and recovery messages

| Situation | Spoken message |
| --- | --- |
| No answer within 6 s (TIMEOUT) | "This is taking longer than usual. Please try again." |
| No connection (NETWORK) | "No internet connection. Please check your connection." |
| Quota reached (RATE_LIMITED) | "The service is busy. Please try again in a minute." |
| Bad request or image too large | "Something went wrong with the picture. Please try again." |
| Model or server failure | "Sorry, something went wrong. Please try again." |
| Too dark (phone check or model) | "It's too dark to see. Try turning on a light." |
| Blurry (phone check or model) | "The picture may be blurry. Hold the phone still and try again." |
| Nothing visible (model) | "I can't see anything clearly. Try moving the phone." |
| No text found (Read) | "I don't see any text. Try moving closer." |
| Dim photo, answer still given | The answer, then "It's a bit too dark, so this may be incomplete. Try turning on a light." |
| Blurry photo, answer still given | The answer, then "The picture may be blurry, so this may not be exact. Hold the phone still and try again." |
| Text runs off the photo (Read) | The text, then "Part of the text is cut off. Try moving the phone back." |
| Short reading left text out (Read) | The text, then "There is more text." |
| Model unsure | "I think it says: …" (Read); "I think this is …" (Describe) |
| Double-tap while waiting | "Still working. Please wait." |
| Camera permission denied | "Camera permission is needed. Allow the camera in your browser settings, then double-tap again." |
| No camera | "I can't find a camera on this device." |
| Camera used by another app | "The camera is being used by another app. Close it, then double-tap again." |
| Insecure connection | "The camera needs a secure connection. Open the app with an https address." |
| Browser cannot use the camera | "This browser can't use the camera. Try Chrome or Safari." |
| Camera still starting | "The camera is still starting. Please double-tap again." |
| Photo could not be taken | "I couldn't take the picture. Please double-tap again." |
| Other camera problem | "Something went wrong with the camera. Please double-tap again." |
