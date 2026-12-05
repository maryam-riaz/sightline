# Study (Member 3 coordinates, everyone runs sessions)

| File                  | Status                 | Purpose                                                        |
| --------------------- | ---------------------- | -------------------------------------------------------------- |
| `consent-form.md`     | template, finish by M2 | Participant consent (mentions images go to Google, not stored) |
| `session-script.md`   | template, finish by M2 | Word-for-word operator script so every session is identical    |
| `counterbalancing.md` | done                   | Which condition each participant gets first                    |
| `sus.md`              | done                   | System Usability Scale sheet + scoring                         |
| `analysis/`           | ready for pilot        | Member 1’s script for task times, errors, SUS, and charts     |
| `prompt-harness/`     | Member 1               | Sample photos + prompt comparison results                      |
| `data/`               | git-ignored            | Exported participant JSON (`P01.json` …). **Never commit.**    |

## Running a session in the app

Open the app on the participant's phone with `/?study=P03&cond=short` (`cond` = the first condition from `counterbalancing.md`; `/dev.html` has links). An operator bar appears at the top: condition (short / detailed), _Find ▶_ / _Read ▶_ (start a task timer), ✓ / ✗ (end it), _End & export_ (downloads `P03.json`). The session is saved after every event, so a reload resumes it. Opening a link for a new participant first ends and downloads the previous one, so no session is lost.

## Exported JSON format (`sightline-study-v1`)

Code: `src/study/studyLog.ts`. Member 1’s [analysis script](analysis/README.md) reads this format. Member 1 and Member 3 should verify a real export during the pilot and change `STUDY_FORMAT` if the shape changes.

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
