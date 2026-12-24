# Personas & scenarios

One persona + one scenario per member, written on Day 4 (see WORK_SPLIT.md). Keep each to about half a page.

## Template

**Name, age, occupation:**
**Vision / other abilities:**
**Tech experience:** phone, screen reader?, apps used
**Goals:**
**Frustrations with current tools:**
**Quote:** "…"

**Scenario:** a short story (5–8 sentences) of this person using Sightline at home or at work, including one moment where something goes wrong and how the app helps them recover.

---

## Persona 1: Fully blind adult (Member 1, Describe mode)

_Fictional design persona for the Describe flow. Validation with blind users is pending._

**Name, age, occupation:** Nadia, 32, customer support specialist.

**Vision / other abilities:** Fully blind. She hears phone speech clearly and uses a white cane when moving around unfamiliar spaces.

**Tech experience:** Uses TalkBack on her Android phone every day for messages, maps, and work apps. She is comfortable with gestures and prefers quick, spoken feedback.

**Goals:** Get a quick sense of an unfamiliar indoor space and find useful objects, such as an empty chair, with as little setup as possible.

**Frustrations with current tools:** Camera controls that require visual framing, descriptions that bury useful objects in a long list, and errors that leave her guessing how to retry.

**Illustrative quote:** “Tell me where the chair is, then let me decide what to do.”

**Scenario:** Nadia arrives early for a training session in an unfamiliar meeting room and wants to find an empty chair. She stops inside the doorway, points her phone into the room, and double-taps in Describe mode. She has already learned Sightline’s gestures and uses its self-voicing mode with TalkBack off. Sightline says the picture may be blurry and asks her to hold the phone still. She steadies the phone and double-taps again. This time it describes a meeting table ahead and mentions a chair at 11 o’clock. She long-presses to hear the description again, then uses her cane to check the space before moving.

## Persona 2: Low-vision older adult reading labels (Member 2, Read mode)

_Proto-persona: built from our assumptions, the proposal (primary and secondary users, the Read task) and published accessibility knowledge, not from interviews. It needs checking with real low-vision users. Our study uses blindfolded sighted participants (`study/session-script.md`), so it can test the Read task but not this persona._

**Name, age, occupation:** Shahnaz Qureshi, 66, retired government-school science teacher.
**Living situation:** lives with her son's family in Lahore. On weekday mornings she is alone at home while the others are at work and school. She manages her own blood-pressure and diabetes tablets and helps in the kitchen.
**Vision / other abilities:** advanced glaucoma, worse over ten years. She sees light, colours and large shapes but can no longer read print, even large print under a magnifier. Hearing is good. She is slow with new gestures and needs to hear something twice before she trusts it.
**Tech experience:** a mid-range Android phone set up by her grandson. She has used TalkBack for two years, mainly for WhatsApp voice notes, calls and YouTube. Her grandson set the volume-key shortcut that turns TalkBack on and off. She has never installed an app herself.
**Current tools:** her family reads labels for her in the evening. Be My Eyes for letters and bills. A reading app (Seeing AI or Google Lookout) that her grandson installed.
**Frustrations with current tools:** waiting for the family, and feeling like a burden. She dislikes showing her medicines and her home to a stranger on a video call. The reading app reads every line of a packet, batch numbers and ingredients included, so she has to listen through all of it to catch the date. She can't tell whether she is aiming the camera right, or whether a number was read correctly. With TalkBack on, the app's small buttons are hard to find.
**Goals:** check the expiry date and dose on her medicines and food on her own, when she needs it. Know when an answer might be wrong. Keep her independence in the kitchen.
**Pain points:** long readouts, aiming, numbers she can't check, privacy, gestures to remember.
**Quote (fictional):** "I don't need the whole packet read to me. I need the date, and I need to know when the phone isn't sure."

**Scenario:** On a Tuesday morning Shahnaz wants to check a packet of biscuits and her blood-pressure tablets before her son leaves for work. She turns TalkBack off with the volume keys, opens Sightline from the home screen and swipes right: a short tone, a buzz in her hand and "Read mode". She holds the biscuit packet in front of the phone and double-taps: a click, a few soft ticks, a rising chime, then "On a biscuit packet: Expiry: 14 03 26. Price: Rs. 50. There is more text." The tablet box is in a dim corner of the kitchen, and the next photo brings a low buzz and "It's too dark to see. Try turning on a light." She moves to the window and tries again. She hears "I think it says: Expiry: 09 2… Part of the text is cut off. Try moving the phone back." She holds the box further away, double-taps once more, hears the full date without "I think", and puts the box aside to ask her son about a new strip.

**How this persona shaped Read mode:** Short gives the key facts first (name, expiry, price, dose) in at most 40 words, instead of the whole label. Unsure or cut-off text is hedged ("I think it says"), and the cut-off advice says what to do. Dark photos get advice before any upload (on-device check). The welcome tells her that photos go to Google Gemini and asks her not to point the camera at other people. See `docs/DECISIONS.md` → Read mode, and the task analysis (Task 2).

## Persona 3: User with a motor impairment or hearing loss (Member 3, Accessibility)
