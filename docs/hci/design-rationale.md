# Design rationale

For each feature: **Problem → Decision → Alternatives considered → HCI principle → Evidence** (pilot/study data, added on Day 7).

## Shared core (all three)

### One tap, one answer: photo on demand instead of live video

### Self-voicing app instead of screen-reader integration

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

### Errors, uncertainty and recovery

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
