# Session script

Follow this **word for word** so every session is the same. _Italic_ = what the operator does; quoted text = what the operator says. About **25 minutes**. Two team members: the **operator** (reads the script, taps the operator bar, keeps notes) and the **spotter** (sits beside the participant, only for safety).

## Before the participant arrives (10 min)

- [ ] Go through the equipment checklist in `materials.md`.
- [ ] Open the participant's link from `counterbalancing.md` on the phone. Check the bar at the top shows `P0X · <first condition>`.
- [ ] Do one test photo yourself: it should be described within a few seconds.
- [ ] Put **set A** on the tape marks. Keep set B and both products out of sight.
- [ ] Have the consent form, notes sheet, 2 SUS sheets and the interview sheet ready, with the participant number written on each.

## 1. Welcome and consent (3 min)

"Thank you for coming. We are testing an app that helps blind people know what is around them by describing what the phone camera sees. We are testing the **app, not you**: if something is hard, that is useful for us to know."

_Hand over the consent form, or read it aloud. Answer questions. Both sign._

## 2. Background questions (1 min)

_Ask and write on the notes sheet (below):_ age range (18–25 / 26–40 / 41–60 / 60+), "How many hours a day do you use a smartphone?", "Have you ever used a screen reader like TalkBack or VoiceOver?", "Can you hear phone speech normally?"

## 3. Safety briefing and blindfold (1 min)

"You will stay seated the whole time. My teammate sits next to you. If you want to stop for any reason, just say **'stop'** and we take the blindfold off right away. Please don't point the camera at people's faces. Are you ready?"

_Spotter helps put the blindfold on. Hand the phone to the participant, screen facing them._

## 4. Tutorial and practice (4 min)

"The app has a short spoken tutorial. Follow what it says."

_Swipe up on the phone → swipe right to "Replay tutorial" → double tap. Let the participant do the tutorial. If they are stuck on a step for more than 1 minute, say only: "Listen to the instruction again."_

"Now try it for a minute: point the phone at the table and double tap to hear what is in front of you."

_After about a minute:_ "Good. Now the real tasks start."

## 5. Part 1 (first condition, set A) (5 min)

_Say once, for the first condition:_

- short: "In this part the app gives **short** descriptions."
- detailed: "In this part the app gives **detailed** descriptions."

_Do the two tasks in the order from `counterbalancing.md`._

**Find task:** "I'm going to touch the top of the screen to start a timer." _Tap **Find ▶**._ "Find the **mug** and touch it. Use **Describe mode**; swipe right or left to change mode, the app says which one is on." _(set B: stapler)_

- _Tap **✓** when they touch the target. Tap **✗** if they give up or after **3 minutes**._

**Read task:** _Place the set A product in their free hand, date side facing away._ "I'm going to touch the top of the screen." _Tap **Read ▶**._ "Tell me the expiry date on this box. Use **Read mode**; swipe right or left to change mode. You can swipe down to stop the voice when you've heard enough."

- _Tap **✓** when they say the correct month and year (`materials.md`). Tap **✗** for a wrong answer they stick with, if they give up, or after **3 minutes**._

## 6. Questionnaire for part 1 (2 min)

_The blindfold stays on._ "I'll read 10 statements about the app you just used. Answer each with a number from 1, strongly disagree, to 5, strongly agree."

_Read the SUS (`sus.md`), write each answer on the "part 1" sheet._

## 7. Part 2 (other condition, set B) (5 min)

_Quietly swap set A for set B on the tape marks. Tap the **other condition** in the bar (short ↔ detailed); the app says which one is now on._

"In this part the app gives **[short / detailed]** descriptions." _Do the two tasks again, same order, with the stapler and the set B product._

## 8. Questionnaire for part 2 (2 min)

_Read the SUS again, write answers on the "part 2" sheet._

## 9. Blindfold off and interview (3 min)

_Spotter helps remove the blindfold._ "That's the end of the tasks. A few last questions."

_Ask the 3 questions in `interview.md`, write short notes._

## 10. End (1 min)

"Thank you very much. If you want your data deleted later, tell any of us your participant number: **P0X**."

_Tap **End & export** → save the downloaded file as `study/data/P0X.json` on the laptop → tap **Close**. Check the file exists before the next participant._

## Operator rules

- **Never help with a task.** Allowed: repeat the instruction, say "Listen to the instruction again", or answer safety questions. Not allowed: hints about direction, gestures or where the object is.
- Don't react to answers ("good", "almost"). Stay neutral until the end.
- If the app breaks (no answer, error repeated 3 times): tap **✗** with a note "app problem", reload the page (the session continues), and carry on.
- Write anything unusual on the notes sheet with the time.

## Notes sheet (print one per participant)

| Field                         | Answer                      |
| ----------------------------- | --------------------------- |
| Participant number            | P                           |
| Date / time / operator        |                             |
| Age range                     | 18–25 / 26–40 / 41–60 / 60+ |
| Smartphone hours per day      |                             |
| Used a screen reader before?  | yes / no                    |
| Hears phone speech normally?  | yes / no                    |
| Part 1 condition / set        | short / detailed · A        |
| Part 2 condition / set        | short / detailed · B        |
| Problems, app errors, remarks |                             |
