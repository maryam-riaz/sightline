# Design rationale

For each feature: **Problem → Decision → Alternatives considered → HCI principle → Evidence** (pilot/study data, added on Day 7).

## Shared core (all three)

### One tap, one answer: photo on demand instead of live video

### Self-voicing app instead of screen-reader integration

## Member 1: Describe mode

### Clock directions and distances

### Short vs detailed descriptions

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
