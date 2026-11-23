# Viva prep

Everyone reads **all** sections. Each member writes the answers for their own feature; teammates add questions they expect.

Format: **Q** → short answer (2–4 sentences) → **evidence** (study data, log numbers, or an HCI principle).

## Whole project (everyone must answer these)

- **Q: What problem does Sightline solve, and for whom?**
- **Q: Walk us through one tap, from gesture to speech.** (camera → image check → API → Gemini → format → speech)
- **Q: Why a web app and not a native app?** (DECISIONS.md)
- **Q: Why is it self-voicing instead of using TalkBack/VoiceOver?**
- **Q: Why photos on demand instead of live video?**
- **Q: How did you evaluate it, and what did you find?**
- **Q: Why blindfolded sighted participants? What are the limitations?**
- **Q: What would you do next?**

## Member 1: Describe mode

- **Q: Why clock directions?**
- **Q: How did you decide how much to say in short vs detailed?** (cognitive load + study results)
- **Q: How did you test the prompt? How fast is it?** (harness table, median response time)
- **Q: Why does the code build the sentence instead of the AI?** (consistency, testability)
- _add more…_

## Member 2: Read mode

- **Q: How do you handle long text?** (chunking, interrupting)
- **Q: How do you stop the AI from confidently saying something wrong?** ("I think…", never guess text)
- **Q: What happens when the network fails or the service is busy?** (retry, spoken messages, logs)
- **Q: How do users know which mode they are in?** (spoken mode name + sound)
- _add more…_

## Member 3: Accessibility & personalisation

- **Q: Why whole-screen gestures instead of buttons?** (Fitts's Law, no targets to find)
- **Q: Which other disabilities did you design for, and how?** (low vision, motor, hard of hearing, elderly)
- **Q: How does a new user learn the gestures?** (tutorial)
- **Q: Why check the image on the phone before sending it?** (error prevention, instant feedback, saves quota)
- _add more…_
