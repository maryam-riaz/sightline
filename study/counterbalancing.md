# Counterbalancing (within-subjects: short vs detailed)

Every participant uses **both** conditions. Half start with _short_, half with _detailed_, so learning and tiredness affect both conditions equally. Task order is balanced too.

The **first part always uses set A**, the second **set B** (`materials.md`). Because the first condition alternates, each condition is paired with set A for 3 participants and with set B for 3, so a slightly easier set can't favour one condition.

| Participant | Part 1 (set A) | Part 2 (set B) | Task order  | Open on the phone           |
| ----------- | -------------- | -------------- | ----------- | --------------------------- |
| P01         | short          | detailed       | find → read | `/?study=P01&cond=short`    |
| P02         | detailed       | short          | find → read | `/?study=P02&cond=detailed` |
| P03         | short          | detailed       | read → find | `/?study=P03&cond=short`    |
| P04         | detailed       | short          | read → find | `/?study=P04&cond=detailed` |
| P05         | short          | detailed       | find → read | `/?study=P05&cond=short`    |
| P06         | detailed       | short          | read → find | `/?study=P06&cond=detailed` |

Task order is the same in both parts of a session (e.g. P03 does read → find in part 1 and again in part 2). Each task order appears 3 times and is paired with both starting conditions.

## Pilot (Day 5, not part of the results)

| Participant | Part 1 (set A) | Part 2 (set B) | Task order  | Open on the phone           |
| ----------- | -------------- | -------------- | ----------- | --------------------------- |
| P91         | short          | detailed       | find → read | `/?study=P91&cond=short`    |
| P92         | detailed       | short          | read → find | `/?study=P92&cond=detailed` |

Pilot files are saved as `study/data/P91.json` and `P92.json`; the analysis ignores participant numbers 90 and above.

Prefix every link with the app address, e.g. `https://sightline-steel-eight.vercel.app/?study=P01&cond=short`. Participant numbers must be `P` + two digits (the app ignores anything else).
