# Study (Member 3 coordinates, everyone runs sessions)

| File                  | Status               | Purpose                                                       |
| --------------------- | -------------------- | ------------------------------------------------------------- |
| `recruitment.md`      | ready, book by Day 4 | Who can take part, invite message, schedule (no names in git) |
| `consent-form.md`     | ready for pilot      | Consent: tasks, risks, photos go to Google, data and rights   |
| `session-script.md`   | ready for pilot      | Word-for-word operator script + notes sheet                   |
| `counterbalancing.md` | done                 | Condition order, sets A/B, task order, link per participant   |
| `materials.md`        | swap items as needed | Object and label sets A and B, table layout, checklist        |
| `sus.md`              | done                 | SUS sheet (read aloud) + scoring table                        |
| `interview.md`        | ready for pilot      | 3 interview questions + notes sheet                           |
| `analysis/`           | ready for pilot      | Member 1’s script for task times, errors, SUS, and charts     |
| `prompt-harness/`     | Member 1             | Sample photos + prompt comparison results                     |
| `data/`               | git-ignored          | Exported participant JSON (`P01.json` …). **Never commit.**   |

## Running a session in the app

Open the app on the participant's phone with `/?study=P03&cond=short` (`cond` = the first condition from `counterbalancing.md`; `/dev.html` has links). An operator bar appears at the top: condition (short / detailed), _Find ▶_ / _Read ▶_ (start a task timer), ✓ / ✗ (end it), _End & export_ (downloads `P03.json`). The session is saved after every event, so a reload resumes it. Opening a link for a new participant first ends and downloads the previous one, so no session is lost.

## Exported JSON format (`sightline-study-v1`)

Code: `src/study/studyLog.ts`. Member 1’s [analysis script](analysis/README.md) reads this format. Member 1 and Member 3 will verify a real export during the pilot. Change `STUDY_FORMAT` if the shape changes.

```jsonc
{
  "format": "sightline-study-v1",
  "participantId": "P03",
  "appVersion": "1014710", // git commit of the deployed app
  "logSessionId": "s_…", // matches the debug-log export of the same session
  "startedAt": 1795966637000, // ms since epoch
  "condition": "detailed", // condition at the end of the session
  "ended": true,
  "exported": true,
  "events": [
    // every event: { t (ms since epoch), event, participantId, condition, taskId?, data? }
    {
      "t": 0,
      "event": "session.start",
      "participantId": "P03",
      "condition": "short",
      "data": { "condition": "short" },
    },
  ],
}
```

| `event`           | When                                                         | `data`                                                               |
| ----------------- | ------------------------------------------------------------ | -------------------------------------------------------------------- |
| `session.start`   | link opened                                                  | `{ condition }`                                                      |
| `condition.start` | operator switched short ↔ detailed                           |                                                                      |
| `task.start`      | _Find ▶_ / _Read ▶_ (`taskId`: `find-object` / `read-label`) |                                                                      |
| `task.end`        | ✓ / ✗, or the task was cut short                             | `{ success: true \| false \| null, ms, reason? }` (`ms` = task time) |
| `capture`         | photo taken                                                  | `{ requestId, mode, detail }`                                        |
| `response.spoken` | answer ready to speak                                        | `{ requestId, ms, words }` (`ms` = capture → answer)                 |
| `repeat`          | long-press "repeat last"                                     | `{ screen }`                                                         |
| `error`           | camera / image check / API error                             | `{ requestId, code }`                                                |
| `gesture`         | every gesture                                                | `{ kind, fingers, ms, screen, action, reason? }`                     |
| `session.end`     | _End & export_                                               | `{ events }`                                                         |

**Measures:** task time = `task.end.data.ms`; success = `task.end.data.success`; gesture errors = `gesture` events with `kind: "unrecognised"` or `action: null`; repeats = `repeat` events with `screen: "main"` (on `settings` it repeats an option); latency = `response.spoken.data.ms`. Filter by `condition` and `taskId`. Gestures with `screen: "tutorial"` are practice, not errors.

## Limitations to report (method section, M3)

- **Blindfolded sighted participants are not blind users.** They lack blind people's everyday strategies (and their screen-reader habits), so results show first-use learnability, not expert use.
- **Friends and family** of the team: likely to be kind in SUS scores and interviews (social-desirability bias). The operator stays neutral and says "we test the app, not you" to reduce it.
- **Small sample** (n = 6, within-subjects): enough to spot usability problems and trends between short and detailed, not for statistical claims.
- **Indoor, one table, two tasks, English only**: results don't cover outdoor navigation or other languages.
- **Photos go to Google's free tier**, so no faces or documents were used; real-world tasks (letters, medicine with names) were not tested.
