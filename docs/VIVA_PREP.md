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

- **Q: Why clock directions?**
- **Q: How did you decide how much to say in short vs detailed?** (cognitive load + study results)
- **Q: How did you test the prompt? How fast is it?** (harness table, median response time)
- **Q: Why does the code build the sentence instead of the AI?** (consistency, testability)
- **Q: Why check the image on the phone before sending it?** (error prevention, instant feedback, saves quota; how thresholds were chosen from the harness photos)
- _add more…_

### Member 1: HCI lead area (study execution and analysis)

- **Q: How did you analyse the study?** (task time and success by condition, SUS scoring, charts)
- **Q: Short vs detailed: which was better, and how sure are you?** (6 participants, within-subjects, effect sizes rather than strong claims)
- **Q: How did you check the data was valid?** (analysis script run after each session, missing-data checks)
- **Q: What went wrong in the sessions, and what would you change?**
- _add more…_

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
