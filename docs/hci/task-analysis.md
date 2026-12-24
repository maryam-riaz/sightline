# Task analysis

Hierarchical task analysis (HTA): goal → subtasks → steps, with the **feedback the user gets at each step** and **what can go wrong**.

## Template

**Goal:** …

| Step | User action | App feedback (sound / vibration / speech / caption) | Possible error | Recovery |
| ---- | ----------- | --------------------------------------------------- | -------------- | -------- |
| 1    |             |                                                     |                |          |

---

## Task 1: Describe a scene (Member 1)

**Goal:** Get a spoken overview of what is in front of the camera and locate a useful object, such as a chair.

**Plan:** Choose Describe mode, aim, capture, and listen (steps 1–4). Recover from a failed capture at step 5. Repeat or request more detail at step 6 if needed.

| Step | User action | App feedback | Possible error | Recovery |
| ---- | ----------- | ------------ | -------------- | -------- |
| 1 | Open Sightline and select Describe mode. | Describe is the default. Switching modes announces the selected mode. | The app is in Read mode. | Swipe left or right until the app announces “Describe mode”. |
| 2 | Stand or sit still and point the phone’s rear camera toward the scene. | The app checks the image after capture. | The camera is blocked or aimed away from the object. | Uncover the lens, adjust the phone angle, and try another capture. |
| 3 | Double-tap anywhere on the main screen and wait. Tap once if single-tap mode is enabled. | The app enters capturing, then thinking. Enabled sound cues give feedback for capture and waiting. Vibration is available on supported devices. | Camera permission is denied, or a response takes too long. | Allow camera access if prompted. If the app reports a timeout, try the capture gesture again. |
| 4 | Listen for the scene summary and the object’s clock direction relative to the phone. | The description is spoken and shown in captions. Straight ahead is announced as “ahead”. | The chair is missing from the answer or the answer sounds uncertain. | Re-aim toward the likely area, hold the phone steady, and capture again. |
| 5 | Follow the spoken advice if the image is too dark, blurry, or unclear. | The app suggests turning on a light, holding still, or moving the phone, depending on the issue. | The same issue persists. | Make one adjustment at a time and double-tap after each adjustment. |
| 6 | Long-press to repeat the last message, or use a two-finger tap for more detail and capture again. | A long-press repeats the last message. A two-finger tap announces the new description length in normal use. | Description length is fixed during a study session. | Repeat the last message or take another photo under the current study condition. |

Phone checks covered live captions, dark-frame rejection and recovery, and speech. Vibration was checked on Android Chrome by Member 2. The timed Find task still needs pilot verification.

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

## Task 3: Change a setting (Member 3)
