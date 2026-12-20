# Viva prep

Everyone reads **all** sections. Each member writes the answers for their own feature **and their HCI lead area**; teammates add questions they expect.

Format: **Q** → short answer (2–4 sentences) → **evidence** (study data, log numbers, or an HCI principle).

## Whole project (everyone must answer these)

- **Q: What problem does Sightline solve, and for whom?**
- **Q: Walk us through one tap, from gesture to speech.** (camera → image check → API → Gemini → format → speech)
- **Q: Why a web app and not a native app?** (DECISIONS.md)
- **Q: Why is it self-voicing instead of using TalkBack/VoiceOver?**
- **Q: Why photos on demand instead of live video?**
- **Q: How did you evaluate it, and what did you find?**
- **Q: Why blindfolded sighted participants? What are the limitations?**
- **Q: Who are your personas, and how did they change the design?** (each member's persona + task analysis)
- **Q: What did the heuristic evaluation find, and what did you fix?** (severity ratings, before/after)
- **Q: What would you do next?**

## Member 1: Describe mode

- **Why clock directions?** They describe where objects are relative to the phone. We limit the prompt to 10, 11, 12, 1, and 2, and say “ahead” for 12. Manual review found sensible directions in 14 of 20 photos, so there is room to improve the estimates.
- **How did you decide on the two description lengths?** Short gives one quick summary and up to three objects. Detailed gives a longer summary and up to six. Both worked as live phone captions, and the pilot and study will show how useful those lengths are on a task.
- **How did you test the prompt and measure speed?** We ran 20 phone photos three times per mode and checked reply validity and directions. The short and detailed medians were 2.80 s and 2.29 s, while 20/60 short and 15/60 detailed requests exceeded the app’s 6-second cutoff. A single live short phone capture returned in 2.93 s, with 1.85 s spent in Gemini. [Harness results](../study/prompt-harness/README.md#results-per-prompt-version)
- **Why does the app format Gemini’s structured reply?** The app can use consistent phrasing for directions, distance, and uncertainty. Unit tests can verify that formatting even when the model chooses different objects.
- **Why check the photo before uploading?** The phone can offer a recovery action immediately for an unusable frame. In the phone test, covering the lens produced a too-dark caption without calling the API, and uncovering it restored capture. The blur thresholds are still provisional.

### Member 1: HCI lead area (study execution and analysis)

- **How will you analyse the study?** The script groups each participant’s results by task and condition, reports task time, success, and errors, and scores the paper SUS responses out of 100. The charts connect each participant’s paired observations. The response timing measures when the answer is ready, before speech begins. [Analysis method](../study/analysis/README.md)
- **Which description length is better?** That is still open. We’ll compare paired Find results and SUS responses across six blindfolded sighted participants and report the sample size and limits. Read results are reported separately because Read mode differs between the conditions: Short gives the key facts in at most 40 words, Detailed reads all the text.
- **How will you check the data?** The script flags missing or duplicate exports, incomplete SUS sheets, and ambiguous task outcomes. It was tested with synthetic sessions generated through the study logger. During the pilot, verify each participant’s two tasks in both conditions and a SUS sheet for each condition before applying the same checks to the main study.
- **What would you change after the pilot?** Review the collected task outcomes and operator notes first. The harness showed some long waits and direction errors. The phone checks covered captions, and speech, cues and vibration have since been heard and felt on an Android phone.

## Member 2: Read mode

- **Q: How do you handle long text?** (chunking, interrupting)
- **Q: How do you stop the AI from confidently saying something wrong?** ("I think…", never guess text)
- **Q: What happens when the network fails or the service is busy?** (retry, spoken messages, logs)
- **Q: How do users know which mode they are in?** (spoken mode name + sound)
- **Q: Why pair vibration patterns with sounds and captions?** (redundant channels, consistent feedback for deaf-blind and hard-of-hearing users)
- _add more…_

### Member 2: HCI lead area (heuristic evaluation and design rationale)

- **Q: How did you run the heuristic evaluation?** (Nielsen's 10 heuristics, each member alone, 45 min, partly blindfolded, severity 0–4)
- **Q: Which heuristics were hardest to apply to an audio-only interface?** (visibility of system status, recognition vs recall)
- **Q: What were the top issues, and what did you fix first?**
- **Q: Why did you design it this way?** (design rationale: gestures, modes, feedback, tied to personas)
- _add more…_

## Member 3: Accessibility & personalisation

- **Q: Why whole-screen gestures instead of buttons?** (Fitts's Law, no targets to find)
  → A blind user can't find a button, so the whole screen is one target: by Fitts's Law, an infinitely large target takes no aiming at all. Gestures are relative (direction, number of fingers), not positional, so they work wherever the hand lands. **Evidence:** gesture logs from the pilot (recognised vs `unrecognised`).
- **Q: Why did you write your own gesture recognizer?** → `@use-gesture/react` has no double-tap, two-finger tap or three-finger long-press. Our recognizer is pure logic, unit-tested gesture by gesture (22 tests), and logs every touch with duration and movement, including **unrecognised** ones with a reason (e.g. "diagonal swipe"), so we can count gesture errors in the study and tune thresholds.
- **Q: How did you make gestures forgiving?** → Generous thresholds: up to 30 px of movement still counts as a tap (tremor), 0.5 s between the two taps of a double-tap, 60 px swipes, crooked swipes accepted. Ambiguous input (diagonal swipe) does nothing rather than guessing: a wrong action is worse than no action (Nielsen #5, error prevention).
- **Q: Which other disabilities did you design for, and how?** (low vision, motor, hard of hearing, elderly)
  → Low vision: large captions (2 sizes) and a yellow-on-black high-contrast theme. Motor: single-tap mode, adjustable hold time, forgiving thresholds. Hard of hearing / deaf-blind: captions of everything spoken, vibration patterns. Elderly / cognitive: adjustable speech rate, short consistent phrasing, spoken tutorial.
- **Q: How does a blind user change a setting?** → Swipe up opens settings and tells them how to use it. One option at a time, always "name: value, 3 of 10"; swipe right/left to move, double-tap to change, and the new value is spoken at once (a new speech rate is heard in the very next sentence). Low memory load (no list to remember) and immediate feedback (Norman).
- **Q: How does a new user learn the gestures?** (tutorial)
- **Q: Why a single-tap mode and an adjustable long-press time?** (motor impairment, reduces the chance of missing a gesture)
  → Some users can't do two taps fast enough or hold still long enough; others trigger a hold by accident. Making both adjustable lets each user fit the app to their own motor ability instead of failing.
- **Q: What happens if the camera is blocked or permission is denied?** → Every camera failure has a spoken sentence saying what happened and what to do. Speech is blocked until the first tap, so the error is captioned at once and spoken on the first double-tap, which also retries the camera.
- _add more…_

### Member 3: HCI lead area (study design and ethics)

- **Q: How did you design the study?** (within-subjects, short vs detailed, counterbalanced order, two tasks, SUS plus 3 interview questions)
- **Q: How did you protect participants?** (consent form, spotter present, no faces or documents, images not stored, data not committed)
- **Q: Why 6 participants and these tasks?** (scope, time, what the tasks measure)
- **Q: How did the pilot change the protocol?**
- _add more…_
