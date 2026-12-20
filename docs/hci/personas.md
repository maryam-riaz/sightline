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

_Proto-persona: built from our assumptions, the proposal (primary user and the Find task), `docs/DECISIONS.md` → Product and published accessibility knowledge, not from interviews. It needs checking with blind users. Our study uses blindfolded sighted participants (`study/session-script.md`), so it can test the Find task but not this persona's years of screen-reader experience._

**Name, age, occupation:** Hamza Siddiqui, 31, customer-service officer on a bank's phone-banking line.
**Living situation:** shares a flat in Rawalpindi with his younger brother and goes to the office by ride-hailing car. At work he moves between his desk, the kitchen and two meeting rooms. Colleagues tidy things away or borrow them, and the things that have been moved are the ones he has to look for.
**Vision / other abilities:** blind from birth, with no light perception. Hearing is good. He is quick with gestures and uses a white cane outdoors.
**Tech experience:** an Android phone. He has used TalkBack every day for eight years, at a fast speech rate, for calls, WhatsApp, email and banking apps. He turns TalkBack on and off with the volume-key shortcut without thinking about it.
**Current tools:** a recognition app's scene mode (Seeing AI or Google Lookout) now and then. Be My Eyes rarely. Most of the time he asks a colleague.
**Frustrations with current tools:** long descriptions that say what is in a room but not where, so he still sweeps the desk with his hands. Finding the right mode and the shutter button with TalkBack swipes. Asking colleagues for small things several times a day. Waiting for a volunteer to answer a call about something that takes two seconds to see.
**Goals:** find his own things (a mug, a charger, a file) quickly and without help. Know what kind of space he is in when he goes somewhere new. One gesture, a short answer, then get on with his work.
**Pain points:** not knowing where things are, long answers, modes and buttons to find, asking for help.
**Quote (fictional):** "Tell me what's there and where it is. Then let me get on with it."

**Scenario:** After a team meeting Hamza realises he has left his phone charger in the meeting room. He turns TalkBack off with the volume keys, opens Sightline, which starts in Describe mode, and stands in the meeting-room doorway. The lights are off, and his double-tap brings a low buzz, two long vibration pulses and "It's too dark to see. Try turning on a light." He finds the switch beside the door and double-taps again: a click, a few soft ticks, a rising chime, then "Meeting room with a long table. A table, ahead. A chair, at 11 o'clock, close. A chair, at 1 o'clock, close." The charger is not among the three objects, so he walks to the table, holds the phone at chest height and tries once more: "Table with papers and a cable. A notebook, ahead, close. A charger, at 2 o'clock, close." He reaches to the right and finds the charger a little nearer the centre than a real 2 o'clock, because the clock positions only cover what the camera sees. He takes it back to his desk without having asked anyone.

**How this persona shaped Describe mode:** every object gets its own clock position, limited in v0.2 to 10–2 o'clock because the photo only covers about 70 degrees, and a distance word ("close" within arm's reach, "far" across the room), so the answer says where as well as what. Short keeps to a summary of at most 10 words and the three objects most useful for finding things or moving safely; Detailed allows six. An unsure object is spoken as "maybe a …", and an unsure summary starts with "I think this is". Dark and blurry photos are caught on the phone before any upload. The whole screen is the target, so there is no shutter button to find. See `docs/hci/design-rationale.md` → Member 1, and the task analysis (Task 1).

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

_Proto-persona: built from our assumptions, the groups the app also supports (`docs/DECISIONS.md` → Product: hard of hearing and deaf-blind users, through captions and vibration) and published accessibility knowledge, not from interviews. It needs checking with hard-of-hearing and deaf-blind users, whom our blindfolded sighted participants (`study/session-script.md`) cannot stand in for. This persona covers hearing loss; motor impairments are covered by single-tap mode, the adjustable hold time and the whole-screen target (same section), not by a persona of their own._

**Name, age, occupation:** Farhan Malik, 44, accounts clerk at a textile mill in Faisalabad.
**Living situation:** lives with his wife and two teenage children. At work he uses a large monitor with screen magnification. In the evenings and in the mill's dim storerooms he relies on other people.
**Vision / other abilities:** Usher syndrome type 2: moderate to severe hearing loss since birth, and retinitis pigmentosa since his twenties, which has left him with tunnel vision and night blindness. He wears two hearing aids. In a quiet room he follows speech well if it is not fast, but short, high beeps are hard to make out through the aids. In good light he can still read very large, high-contrast text in the centre of his vision. His hands are steady.
**Tech experience:** an Android phone with the largest font size and high-contrast text turned on. He does not use TalkBack. He uses WhatsApp, mostly for text messages, and the phone's magnifier.
**Current tools:** the magnifier in good light. His children read things for him. He tried a volunteer video call once.
**Frustrations with current tools:** speech that is too fast to follow through hearing aids. Short beeps he cannot hear, so he can't tell whether an app is working. Video calls he can't hear well. Small text and grey-on-white screens. Nothing helps in a dim room, where his eyes fail first.
**Goals:** get every answer in more than one way: speech he can follow, large captions he can read and vibration he can feel. Find and read things in the storeroom without calling someone.
**Pain points:** fast speech, quiet high beeps, small or low-contrast text, dim light.
**Quote (fictional):** "If I can't hear it, I need to read it or feel it. And please, not so fast."

**Scenario:** After the tutorial Farhan decides the speech is too fast and the beeps are no use to him. He swipes up, hears a faint chime and "Settings. Swipe right or left to move, double tap to change, swipe down to close. Speech rate: 1.1 times. 1 of 10.", and reads the same option in large yellow letters. He double-taps to slow it down but hears "Speech rate: 1.3 times", faster than before, and has to go on through 1.6 and 2 until "Speech rate: slower, 0.8". He swipes left three times to "Sound cues: on. 8 of 10." and double-taps for "Sound cues: off", then swipes left twice more and makes the captions extra large. The next morning, in the mill's storeroom, a double-tap at a shelf brings two long vibration pulses and the caption "It's too dark to see. Try turning on a light." He switches on the storeroom light and double-taps again. This time he feels one short buzz and then nothing for several seconds, so he double-taps once more, feels a tick and reads "Still working. Please wait." Then two short pulses, and the answer is spoken slowly and shown in large captions.

**How this persona shaped the accessibility settings:** everything spoken is also captioned, in two sizes (30 px, extra large 42 px), in yellow on black when high contrast is on. Each sound cue has a matching vibration pattern on Android. The speech rate goes down to 0.8, and each change is heard at once at the new rate. Sound cues and vibration can be turned off separately, but speech cannot, because it is the only output a blind user gets. The persona also shows two gaps. With sound cues off, nothing but the caption's status line marks the wait for an answer. Long captions are cut off at the top (open issue 11 in `heuristic-evaluation.md`). See `docs/hci/design-rationale.md` → Sound cues and haptics, Settings for different abilities, and the task analysis (Task 3).
