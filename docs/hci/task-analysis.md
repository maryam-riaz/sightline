# Task analysis

Hierarchical task analysis (HTA): goal → subtasks → steps, with the **feedback the user gets at each step** and **what can go wrong**.

## Template

**Goal:** …

| Step | User action | App feedback (sound / vibration / speech / caption) | Possible error | Recovery |
| ---- | ----------- | --------------------------------------------------- | -------------- | -------- |
| 1    |             |                                                     |                |          |

---

## Task 1: Describe what is in front of me (Member 1)

**Goal:** find out what is on the table in front of him and where the mug is, then touch it. This is the study's Find task (`study/materials.md`, `study/session-script.md`): the mug about 40 cm away at 12 o'clock, four other objects at 9, 10, 2 and 3 o'clock, the participant seated with the phone at chest height.
**User:** Persona 1 (Hamza, fully blind, a TalkBack user).
**Starting state:** Sightline is on the home screen and the tutorial is done. The app opens in Describe mode, Short length (default settings).

Gestures, sounds and wording are taken from the current code: `src/App.tsx`, `src/input/modes.ts`, `api/_lib/prompts.describe.ts`, `src/ai/format.describe.ts`, `src/ai/format.common.ts`, `src/output/cues.ts`, `src/output/haptics.ts`.

### Hierarchy

```
0. Describe what is in front of me and find the mug
   Plan 0: 1 → 2 → 3 only if the mode is not Describe → 4 only if more objects are wanted → 5 → 6 → 7.
           If 6 gives advice or doesn't name the mug: 8, then 5–6 again. 9 at any time.

   1. Get ready
      1.1 Turn TalkBack off (Android volume-key shortcut)
      1.2 Open Sightline from the home screen
      1.3 Hold the phone at chest height, screen facing you, camera facing out
      Plan 1: 1.1 before 1.2. With TalkBack on, TalkBack takes the gestures and both voices speak.

   2. Find out the current mode
      2.1 Recall that the app opens in Describe mode, or press and hold to hear the last message
          ("Double tap anywhere to describe what is in front of you." on a fresh start)

   3. Switch to Describe mode
      3.1 Swipe left or right with one finger
      3.2 Listen: mode tone, short vibration, "Describe mode"
      Plan 3: two modes, so one swipe from Read always lands on Describe.

   4. Choose how much to hear (optional)
      4.1 Tap once with two fingers
      4.2 Listen: "Detailed descriptions" (or "Short descriptions")
      Plan 4: Short names up to 3 objects, Detailed up to 6. Choose Detailed if Short left the
              mug out. In a study session the length is fixed and the app says so.

   5. Take the photo
      5.1 Point the phone at the table, straight ahead
      5.2 Double-tap anywhere (single tap in single-tap mode)
      5.3 Wait: click and short vibration, then a soft tick every 0.65 s
      Plan 5: 5.1 → 5.2 → 5.3. Another double-tap while waiting starts no second photo.

   6. Listen to the answer
      6.1 Rising chime and vibration, then a summary and up to 3 objects, for example
          "Table with a mug and a notebook. A mug, ahead, close. A notebook, at 11 o'clock, close."
      6.2 Decide: is the mug named? Where (clock position) and how far (distance word)?
          Did the answer say "I think this is" or "maybe a"?
      Plan 6: mug named and not hedged → 7. Hedged or not named → 8.

   7. Reach the mug
      7.1 Turn towards the clock position: 12 "ahead", 11 or 1 a little left or right,
          10 or 2 at the edge of the photo
      7.2 Judge the distance: "close" within arm's reach, no word a few steps, "far" across the room
      7.3 Move the hand slowly along the table and touch the mug
      Plan 7: not "close" → move towards it, then 5–6 again to check.

   8. Recover
      8.1 Too dark → turn on a light
      8.2 Blurry → hold the phone still
      8.3 "I can't see anything clearly" → point the phone at the table again
      8.4 Mug not named → turn the phone a little left or right, or choose Detailed (4)
      8.5 Hedged answer → move a little closer
      8.6 Service problem (slow, offline, busy) → wait a moment
      Plan 8: do what the app said, then 5–6 again.

   9. Repeat or stop
      9.1 Press and hold (0.6 s by default) → the last answer again
      9.2 Swipe down → stop speaking
```

### Steps, feedback and errors

| Step | User action | App feedback (sound / vibration / speech / caption) | Possible error | Recovery |
| ---- | ----------- | --------------------------------------------------- | -------------- | -------- |
| 1    | Turn TalkBack off, open Sightline | Nothing until the first touch: browsers block speech before it. The caption shows the last message | TalkBack left on: TalkBack takes the gestures and both voices speak | Turn TalkBack off with the volume keys (open issue 13 in `heuristic-evaluation.md`) |
| 2    | Press and hold (optional) | "Double tap anywhere to describe what is in front of you." on a fresh start, otherwise the last message | Hold released too early: counted as a tap, so nothing happens and nothing is said (in single-tap mode it takes a photo) | Hold a little longer, or lengthen the hold time in settings |
| 3    | Swipe right (or left) | Single mid tone, 80 ms vibration, "Describe mode" (caption too) | Swipe too short or diagonal: nothing happens, logged as unrecognised | Swipe again, longer. "Read mode" heard → swipe once more |
| 4    | Two-finger tap (optional) | "Detailed descriptions" / "Short descriptions". In a study session: "Description length is fixed for this session." | Fingers not down together: read as a double tap, which takes a photo instead | Let the answer finish, then tap with both fingers at the same time |
| 5    | Point the phone, double-tap | Short high click, 30 ms vibration, then a soft tick every 0.65 s while waiting | Double-tap again while waiting | Tick vibration and "Still working. Please wait." The first photo carries on |
| 5a   | (photo checked on the phone) | Too dark: low falling buzz, two long vibration pulses, "It's too dark to see. Try turning on a light." No upload | Room too dark, lens covered | Turn on a light, double-tap again |
| 5b   | (photo checked on the phone) | Blurry: buzz, then "The picture may be blurry. Hold the phone still and try again." | Hand moving | Hold still, double-tap again |
| 6    | Listen | Two rising notes, two short vibration pulses, then "Table with a mug and a notebook. A mug, ahead, close. A notebook, at 11 o'clock, close." | Short names only 3 objects, chosen as the most useful for finding things or moving safely, so the mug may be left out | Turn the phone a little and double-tap again; outside a study, two-finger tap for Detailed (up to 6 objects) |
| 6a   | Listen | "I think this is a kitchen counter…" or "Maybe a cup, ahead, close." | Gemini unsure: odd angle, clutter, poor light | Move a little closer and double-tap again. Check by touch |
| 6b   | Listen | Buzz, "I can't see anything clearly. Try moving the phone." | Phone pointed at the ceiling, the floor or a wall | Hold the phone at chest height, pointed at the table |
| 6c   | Listen | Description, then the caution "It's a bit too dark, so this may be incomplete. Try turning on a light." (or the blurry version) | Dim light: some objects named | Turn on a light to confirm |
| 6d   | Listen | A wrong object, said with the success chime (v0.2 harness: a sofa called armchairs; a box said to be in the person's hand) | Gemini mistake; the same photo can also get a different answer on another try | The app can't detect it. Check by touch, or take another photo from a slightly different angle |
| 6e   | Wait | Ticks for up to 6 s, then buzz and "This is taking longer than usual. Please try again." | Slow network or overloaded Gemini (v0.2 harness: 20/60 Short and 15/60 Detailed requests over 6 s). One automatic retry happens first | Double-tap again |
| 6f   | Wait | Buzz, "No internet connection. Please check your connection." or "The service is busy. Please try again in a minute." | Offline, or the daily limit reached | Reconnect, or wait a minute |
| 7    | Turn and reach | None from the app: the hand finds the mug | "At 2 o'clock" taken as a real clock face: the photo's right edge is only about 35° to the right (half of the 70° the prompt assumes), not 60° | Turn the phone towards the object and double-tap again until it is "ahead" |
| 9    | Press and hold / swipe down | The last answer again / speech stops | Hold released too early: counted as a tap, so nothing happens | Hold a little longer, or lengthen the hold time in settings |

### Decision points

- **Which mode?** The app opens in Describe mode and names the mode on every swipe, so the user hears it rather than remembering it.
- **Short or Detailed?** Short is quicker to hear: a summary of at most 10 words and 3 objects. Detailed gives an 18-word summary and up to 6 objects, so the mug is more likely to be named. In a study session the operator sets the length.
- **Where is it?** Each object comes with a clock position and, when useful, a distance word. "Ahead" (12 o'clock) is the most reliable direction to reach along, so turning until the object is "ahead" is the safest strategy.
- **Trust the answer?** "I think this is" and "maybe a" mean "check again". A plain answer with the success chime means Gemini reported it was sure, which is no guarantee: manual review of the v0.2 harness found sensible directions in 14 of 20 photos (`DECISIONS.md` → Member 1 verification).
- **Which recovery?** Photo problems come with one action (light, hold still, move the phone). A missing object gets no message: the user has to decide to turn or choose Detailed.

### Comparison with existing approaches

Analytical comparison, not measured. It counts steps on the success path once the app is open. The other approaches are described only as far as the rest of our documents describe them; what a scene mode says depends on the app and its version.

| | Sightline (Describe, Short) | Scene mode in a general recognition app (for example Seeing AI, Google Lookout) | Volunteer video call (Be My Eyes) |
| --- | --- | --- | --- |
| Get to the right mode | None: the app opens in Describe mode. 1 swipe from Read, mode spoken | Find the mode with TalkBack swipes, then double-tap it | Start a call, wait for a volunteer |
| Take the photo | 1 double-tap anywhere | Find and activate the capture button with TalkBack | Point the camera as the volunteer asks |
| Where things are | A clock position and distance word for each object | Depends on the app and version | The volunteer can guide the hand live ("a bit to the left") |
| Follow-up | Another photo; no questions | Depends on the app | Ask questions |
| Memory load | 6 whole-screen gestures, mode always spoken | TalkBack gestures plus the app's screen layout | Low, but depends on another person |
| Privacy | One photo to Google Gemini, not kept by Sightline | Depends on the app | A stranger sees the room |

### Where Sightline saves effort or memory

- **No targets to find:** every gesture works anywhere on the screen (Fitts's Law), so step 5 needs aiming only at the table, not at a button.
- **Describe is the start mode:** for this task, steps 2–4 can be skipped.
- **Where, not just what:** each object has its own clock position and distance word (step 6), so the user knows which way to reach.
- **Short by default:** a summary of at most 10 words and 3 objects is quick to hear and remember.
- **Recovery is named:** too dark and blurry photos are caught on the phone before any upload, each with one action (steps 5a–5b).
- **Uncertainty is heard:** "I think this is" and "maybe a" tell the user to check again (step 6a).
- **Never silent:** a double-tap while waiting gives "Still working", and each failure has its own sentence (steps 5, 6e–6f).

**Problems this analysis shows** (not yet in the findings table of `heuristic-evaluation.md`; to be merged with Member 1's evaluation):

- Clock positions describe the photo, not a real clock face around the user: "2 o'clock" is the photo's right edge, about 35° to the right, where a real 2 o'clock is 60°. The tutorial never explains clock positions. (Heuristic 2, match with the real world.)
- Short names only 3 objects chosen for finding things or moving safely, so the object the user wants may be left out, and the answer doesn't say whether anything else was seen. (Heuristic 1.)
- A wrong object is said with the same success chime as a right one, and the same photo can get a different answer on another try (`study/prompt-harness/README.md`). (Heuristic 5.)
- Step 1 is silent and needs TalkBack turned off (open issues 12–13), and a quarter to a third of v0.2 requests took over 6 s (open issue 10).

## Task 2: Read a product label (Member 2)

**Goal:** read the expiry date on a food packet. This is the study's Read task (`study/materials.md`, `study/session-script.md`).
**User:** Persona 2 (Shahnaz, low vision, a TalkBack user).
**Starting state:** Sightline is on the home screen and the tutorial is done. The packet is in her free hand, date side unknown. The app opens in Describe mode, Short length (default settings).

Gestures, sounds and wording are taken from the current code: `src/App.tsx`, `src/input/modes.ts`, `src/ai/format.read.ts`, `src/ai/format.common.ts`, `src/output/cues.ts`, `src/output/haptics.ts`.

### Hierarchy

```
0. Read the expiry date on a food packet
   Plan 0: 1 → 2 → 3 if the mode is not Read → 4 only if the full label is wanted → 5 → 6.
           If 6 gives no clear date: 7, then 5–6 again. 8 at any time.

   1. Get ready
      1.1 Turn TalkBack off (Android volume-key shortcut)
      1.2 Open Sightline from the home screen
      Plan 1: 1.1 before 1.2. With TalkBack on, TalkBack takes the gestures and both voices speak.

   2. Find out the current mode
      2.1 Recall the last mode announcement, or press and hold to hear the last message again

   3. Switch to Read mode
      3.1 Swipe left or right with one finger
      3.2 Listen: mode tone, short vibration, "Read mode"
      Plan 3: 3.1 → 3.2. There are two modes, so one swipe from Describe always lands on Read.
              If "Describe mode" is heard, swipe again.

   4. Choose how much to hear (optional)
      4.1 Tap once with two fingers
      4.2 Listen: "Detailed reading. All the text." (or "Short reading. Key facts only.")
      Plan 4: keep Short for a date. Choose Detailed only if Short said "There is more text"
              and the rest is wanted. In a study session the length is fixed and the app says so.

   5. Take the photo
      5.1 Hold the packet 20–30 cm in front of the phone, the side that may have the date towards the camera
      5.2 Double-tap anywhere (single tap in single-tap mode)
      5.3 Wait: click and short vibration, then a soft tick every 0.65 s
      Plan 5: 5.1 → 5.2 → 5.3. Another double-tap while waiting starts no second photo.

   6. Listen to the answer
      6.1 Rising chime and vibration, then the text, for example
          "On a biscuit packet: Expiry: 14 03 26. Price: Rs. 50. There is more text."
      6.2 Decide: was a date heard? Did the answer start with "I think it says"?
      Plan 6: date heard and not hedged → done. Hedged → 5 again to confirm. No date → 7.

   7. Recover
      7.1 Too dark → move to a light
      7.2 Blurry → hold the phone still
      7.3 Cut off → move the phone back
      7.4 No text, or no date in the key facts → turn the packet to the next side
      7.5 Service problem (slow, offline, busy) → wait a moment
      Plan 7: do what the app said, then 5–6 again. Turn the packet one side at a time.

   8. Repeat or stop
      8.1 Press and hold (0.6 s by default) → the last answer again
      8.2 Swipe down → stop speaking
```

### Steps, feedback and errors

| Step | User action | App feedback (sound / vibration / speech / caption) | Possible error | Recovery |
| ---- | ----------- | --------------------------------------------------- | -------------- | -------- |
| 1    | Turn TalkBack off, open Sightline | Nothing until the first touch: browsers block speech before it. The caption shows the last message | TalkBack left on: TalkBack takes the gestures and both voices speak | Turn TalkBack off with the volume keys (open issue 13 in `heuristic-evaluation.md`) |
| 3    | Swipe right (or left) | Single mid tone, 80 ms vibration, "Read mode" (caption too) | Swipe too short or diagonal: nothing happens, logged as unrecognised | Swipe again, longer. "Describe mode" heard → swipe once more |
| 4    | Two-finger tap (optional) | "Detailed reading. All the text." / "Short reading. Key facts only." | Fingers not down together: read as a double tap, which takes a photo instead | Let the answer finish, then tap with both fingers at the same time |
| 5    | Hold the packet, double-tap | Short high click, 30 ms vibration, then a soft tick every 0.65 s while waiting | Double-tap again while waiting | Tick vibration and "Still working. Please wait." The first photo carries on |
| 5a   | (photo checked on the phone) | Too dark: low falling buzz, two long vibration pulses, "It's too dark to see. Try turning on a light." No upload | Room too dark, lens covered | Move to a light, double-tap again |
| 5b   | (photo checked on the phone) | Blurry: buzz, then "The picture may be blurry. Hold the phone still and try again." | Hand moving | Hold still, double-tap again |
| 6    | Listen | Two rising notes, two short vibration pulses, then "On a biscuit packet: Expiry: … Price: … There is more text." | The date is on another side | Turn the packet, double-tap again |
| 6a   | Listen | "I think it says: Expiry: 09 2…" (unsure, or a "..." in the text) | Glare, small print, a curved packet | Double-tap again from a slightly different angle. Don't trust a hedged date |
| 6b   | Listen | Text, then "Part of the text is cut off. Try moving the phone back." | Packet too close, edge out of view | Move the phone back, double-tap again |
| 6c   | Listen | Buzz, "I don't see any text. Try moving closer." | Blank side, or too far away | Turn the packet or move closer |
| 6d   | Listen | Text read, then the caution "It's a bit too dark, so this may be incomplete. Try turning on a light." (or the blurry version) | Dim light: some text read | Move to a light to confirm the date |
| 6e   | Wait | Ticks for up to 6 s, then buzz and "This is taking longer than usual. Please try again." | Slow network or overloaded Gemini. One automatic retry happens first | Double-tap again |
| 6f   | Wait | Buzz, "No internet connection. Please check your connection." or "The service is busy. Please try again in a minute." | Offline, or the daily limit reached | Reconnect, or wait a minute |
| 8    | Press and hold / swipe down | The last answer again / speech stops | Hold released too early: counted as a tap, so nothing happens and nothing is said (in single-tap mode it takes a photo) | Hold a little longer, or lengthen the hold time in settings |

### Decision points

- **Which mode?** The user must know the mode before the double-tap. The app names it on every swipe, so the user hears it rather than remembering it.
- **Short or Detailed?** Short is the default and enough for a date: the prompt puts the expiry date second, after the name. Detailed is for reading everything (instructions, ingredients).
- **Trust the answer?** "I think it says" and "Part of the text is cut off" mean "check again". A plain answer with the success chime means the AI reported it was sure. That is no guarantee: the v0.5 text has not been checked by hand yet (`DECISIONS.md` → Read mode).
- **Which recovery?** The app's sentence names the action (light, hold still, move back, move closer), so the user doesn't have to diagnose the problem.

### Comparison with an existing reading app

Analytical comparison, not measured. It counts steps on the success path once the app is open. The other apps' steps come from their published descriptions and can differ by version.

| | Sightline (Read, Short) | Live text mode in a general reading app (for example Seeing AI Short Text, Google Lookout Text) | Volunteer video call (Be My Eyes) |
| --- | --- | --- | --- |
| Get to the right mode | 1 swipe, mode spoken | Find the mode with TalkBack swipes, then double-tap it | Start a call, wait for a volunteer |
| Take the reading | 1 double-tap anywhere | Point and hold still: text is read as it comes into view | Follow the volunteer's aiming instructions |
| What you listen to | At most 40 words, the expiry date near the start | Every line in view, including batch numbers and ingredients | The volunteer's answer |
| Knowing if it's wrong | "I think it says", "cut off" | The user has to judge | Ask the volunteer to check |
| Memory load | 6 whole-screen gestures, mode always spoken | TalkBack gestures plus the app's screen layout | Low, but depends on another person |
| Privacy | One photo to Google Gemini, not kept by Sightline | Depends on the app | A stranger sees the home and the medicines |

### Where Sightline saves effort or memory

- **No targets to find:** every gesture works anywhere on the screen (Fitts's Law). Step 5 needs no aiming at a button, only at the packet.
- **Mode and length are spoken** on every change (steps 3–4), so the user hears the state instead of remembering it.
- **Key facts first:** Short reads the expiry date near the start in at most 40 words, so the user doesn't listen through batch codes (v0.2 Short reached 139 words; v0.5 at most 27).
- **Recovery is named:** too dark, blurry, cut off and no text each come with one action, and too dark or blurry photos are caught on the phone before any upload (steps 5a–5b).
- **Uncertainty is heard,** so a doubtful date is checked again rather than trusted (step 6a).
- **Never silent:** a double-tap while waiting gives "Still working", and each failure has its own sentence (steps 5, 6e–6f).
- **Repeat on demand:** press and hold replays the answer, so the user doesn't have to remember the date (step 8).

**Problems this analysis shows** (details and status in `heuristic-evaluation.md`): step 1 is silent and needs TalkBack turned off (open issues 12–13). "There is more text" doesn't say how to hear the rest (open issue 16). Long Detailed captions are cut off at the top for users who read them (open issue 11).

## Task 3: Change speech rate and turn off sound cues in settings (Member 3)

**Goal:** slow the speech from the default 1.1 to 0.8 and turn off sound cues, then go back to the main screen. Changing a setting is the supporting task next to the study's two core tasks.
**User:** Persona 3 (Farhan, hard of hearing with tunnel vision; hearing aids, no TalkBack).
**Starting state:** the main screen in Describe mode, default settings (speech rate 1.1, sound cues on). Settings have not been opened since the app was loaded, so they open on the first option, Speech rate.

Gestures, sounds and wording are taken from the current code: `src/settings/settingsMenu.ts`, `src/settings/useSettingsMenu.ts`, `src/settings/settings.ts`, `src/settings/SettingsScreen.tsx`, `src/input/gestures.ts`, `src/App.tsx`, `src/output/cues.ts`, `src/output/haptics.ts`.

### Hierarchy

```
0. Change the speech rate to 0.8 and turn off sound cues
   Plan 0: 1 → 2 → 3 → 4 → 6. 5 at any time to check. 7 is the first photo afterwards.

   1. Open settings
      1.1 Swipe up with one finger
      1.2 Listen: settings chime, then "Settings. Swipe right or left to move, double tap to change,
          swipe down to close. Speech rate: 1.1 times. 1 of 10."
      Plan 1: the first time after the app loads, settings open on Speech rate. Later they open on
              the last option visited (the position is kept while the app stays open).

   2. Slow the speech down
      2.1 Double-tap anywhere (single tap in single-tap mode)
      2.2 Listen: tick vibration, "Speech rate: 1.3 times", spoken at the new rate
      2.3 Repeat 2.1–2.2 until "Speech rate: slower, 0.8"
      Plan 2: values only go up and wrap round: 1.1 → 1.3 → 1.6 → 2 → 0.8 → normal → 1.1.
              0.8 is 4 double-taps away, after the three faster rates. One tap too many gives
              "normal", and 0.8 is then 5 taps away.

   3. Move to Sound cues
      3.1 Swipe left (previous option) 3 times
      3.2 Listen each time: tick vibration and the option with its position:
          "Replay tutorial. Double tap to start. 10 of 10." → "Vibration: on. 9 of 10." →
          "Sound cues: on. 8 of 10."
      Plan 3: the list wraps, so 3 swipes left are shorter than 7 swipes right.
              Stop when "Sound cues" is heard. Don't double-tap on Replay tutorial.

   4. Turn sound cues off
      4.1 Double-tap
      4.2 Listen: tick vibration, "Sound cues: off"
      Plan 4: a second double-tap turns them back on, so listen before tapping again.

   5. Check (optional)
      5.1 Press and hold → the last sentence again ("Sound cues: off")
      5.2 Or swipe right, then left → the option again, with its position

   6. Close settings
      6.1 Swipe down (or up)
      6.2 Listen: "Settings closed. Describe mode." No chime now that sound cues are off
      Plan 6: each change was saved when it was made; closing never asks to save or cancel.

   7. Use the new settings (the next photo)
      7.1 Double-tap: 30 ms vibration only; no click and no ticks while waiting
      7.2 Two short pulses (an answer) or two long pulses (a problem), then speech at 0.8
```

### Steps, feedback and errors

| Step | User action | App feedback (sound / vibration / speech / caption) | Possible error | Recovery |
| ---- | ----------- | --------------------------------------------------- | -------------- | -------- |
| 1    | Swipe up | Settings chime (two overlapping notes), "Settings. Swipe right or left to move, double tap to change, swipe down to close. Speech rate: 1.1 times. 1 of 10." The screen shows "Settings · 1 of 10" and the option in large text | Swipe too short or diagonal: nothing happens, logged as unrecognised | Swipe again, longer |
| 2    | Double-tap | 10 ms tick vibration, then "Speech rate: 1.3 times", already at the new rate. No sound cue | The user wanted slower and hears faster | Keep double-tapping: "Speech rate: 1.6 times", "Speech rate: 2 times", then "Speech rate: slower, 0.8" |
| 2a   | Double-tap too slowly | Nothing: two taps more than 0.5 s apart count as two single taps, which the settings screen ignores outside single-tap mode | The user can't tell whether the tap was noticed | Tap faster, or turn on "Single tap to take a photo" (option 3), which also lets one tap change an option |
| 2b   | One double-tap too many | "Speech rate: normal" | 0.8 passed | Five more double-taps go round to 0.8 again |
| 3    | Swipe left, 3 times | Tick vibration and each option: "Replay tutorial. Double tap to start. 10 of 10.", "Vibration: on. 9 of 10.", "Sound cues: on. 8 of 10." | Swipe right instead: "Description length: short. 2 of 10." | Swipe left to go back, or carry on to the right (7 swipes in all) |
| 3a   | Double-tap on Replay tutorial by mistake | Chime, "Starting tutorial." and the tutorial's welcome | The tutorial starts | Swipe down: "Tutorial skipped. You can replay it from settings. Describe mode." Swipe up: settings reopen on Replay tutorial, and Sound cues is 2 swipes left |
| 4    | Double-tap | Tick vibration, "Sound cues: off" | A second double-tap: "Sound cues: on" | Double-tap once more |
| 5    | Press and hold (optional) | The last sentence again: "Sound cues: off" | Released too early: a single tap, ignored, nothing said | Hold a little longer (0.6 s by default) |
| 6    | Swipe down | "Settings closed. Describe mode." No chime, because sound cues are now off | Swipe too short: nothing happens | Swipe again, longer |
| 7    | Double-tap (the next photo) | 30 ms vibration, then no sound and no vibration while waiting; only "thinking" in the caption's status line. Then two short pulses and the answer at 0.8 | A wait of several seconds with nothing to hear or feel: the user may think the photo failed | Double-tap: tick vibration and "Still working. Please wait." |

### Decision points

- **Which way to swipe?** The position ("1 of 10", "10 of 10") says where the user is, and the list wraps. To pick the shorter way to Sound cues (left, 3 swipes), the user has to know roughly where it is in the list; the menu doesn't list the options when it opens.
- **When to stop double-tapping?** Each value is spoken at the new rate, so the user judges the rate by hearing it. The order is fixed and only goes up.
- **Is it saved?** Yes: each change is applied and saved (`localStorage`) as soon as it is made. There is nothing to confirm, and the only undo is to tap round to the old value.
- **Cues off, vibration on?** Turning off sound cues leaves speech, captions and vibration. With vibration off too, only speech and captions are left.

### Gesture count (analytical)

| Subtask | Gestures | Sentences heard |
| --- | --- | --- |
| Open settings | 1 swipe up | 1 |
| Speech rate 1.1 → 0.8 | 4 double-taps | 4 |
| Move to Sound cues | 3 swipes left | 3 |
| Sound cues off | 1 double-tap | 1 |
| Close settings | 1 swipe down | 1 |
| **Total** | **10** | **10** |

A way to step a value down would make 0.8 two steps from the default (1.1 → normal → 0.8) instead of four, without passing the faster rates.

### Where Sightline saves effort or memory

- **One option at a time:** always "name: value" with its position, so nothing has to be remembered from a list (recognition rather than recall).
- **Instructions on opening:** how to move, change and close is spoken every time settings open (step 1).
- **Feedback at the new rate:** the confirmation is spoken at the new speech rate, so the user hears the result straight away (step 2).
- **No save step:** each change is applied and saved at once (steps 2 and 4).
- **Same gestures as the main screen:** swipe left or right moves, double-tap acts, swipe down leaves, press and hold repeats.
- **More than one channel:** a tick vibration on every move and change, and large text on the screen (30 px label, 40 px value, yellow on black in high contrast), so a user who hears poorly can still follow.
- **The list wraps:** any of the 10 options is at most 5 swipes away.

**Problems this analysis shows** (not yet in the findings table of `heuristic-evaluation.md`; to be merged with Member 3's evaluation):

- Values only go up. Slowing from the default means hearing 1.3, 1.6 and 2 first, the fastest speech at the moment the user wants it slower, and one tap too many costs five more. (Heuristics 3 and 7.)
- With sound cues off, the wait for an answer has no sound and no vibration: the thinking tick is a sound cue with no vibration pattern. Only the caption's status line shows "thinking". (Heuristic 1; makes open issue 10 worse for these users.)
- A slow double-tap, or a single tap outside single-tap mode, is ignored on the settings screen without any feedback (like open issue 14 on the main screen).
