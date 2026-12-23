# Study analysis (Member 1)

The Node script reads `sightline-study-v1` session exports and SUS answers transcribed from the paper sheets. Run it from the repo root with Node 22.12+.

```powershell
node study/analysis/analyze.mjs
node study/analysis/analyze.mjs --pilot
node --test study/analysis/analyze.test.mjs
```

Save each export as `study/data/P01.json`, `P02.json`, and so on. If the browser downloads a second copy such as `P01 (1).json`, keep only the export you intend to analyze. The script rejects duplicate participant exports instead of picking one. The default mode excludes IDs P90–P99. Pilot mode includes only those IDs and checks for P91 and P92.

Transcribe the ten item responses in order into `study/data/sus.json`. Each participant needs one row for each condition, regardless of which condition came first. The example below is synthetic and scores 80.

```json
[
  {
    "participantId": "P01",
    "condition": "short",
    "answers": [4, 2, 5, 2, 4, 2, 5, 2, 4, 2]
  }
]
```

Use `null` in a missing answer's slot. The script leaves that sheet unscored and flags the gap. A missing default `sus.json` is allowed while checking app exports. Participants with a complete SUS sheet and a matching session export contribute to the average for that condition. SUS is a score out of 100, not a percentage.

For exports in another folder, pass `[data-dir] [sus-json] [output-dir]` in that order. By default the output is inside `study/data/analysis/` or `study/data/pilot-analysis/`. Keep real exports, SUS responses, and participant-level reports in the git-ignored data folder.

## Reading the results

- `summary.json` gives the participant × condition × task results and all their recorded attempts, plus overall and per-task summaries for each condition. It also lists missing exports and gaps to resolve before reporting results.
- Task duration comes from `task.end.data.ms` for a matched task start and end. Success rate uses recorded successes and failures as its denominator. Missing, abandoned, incomplete, and ambiguous outcomes are flagged. If a task has multiple scored attempts in the same condition, the script keeps the attempts visible and excludes that task from the success and duration summaries until the discrepancy is resolved. The mean task time uses successful tasks. Completed tasks in an open session can appear in provisional results, with the unclosed session flagged.
- Gesture errors exclude tutorial gestures. Repeats count only on the main screen. Gesture errors, app errors, and repeats are counted across task attempts. Time to answer ready uses `response.spoken.data.ms` and requires a matching capture request ID within the same attempt. This metric includes camera preparation and processing and ends before speech begins. Operator checks and practice outside timed tasks are excluded. An answer or app error arriving after its task has changed is flagged and excluded.
- `task-time.svg` shows successful times for Find and Read separately. `sus-score.svg` shows complete scores. Each pair of observations for the same participant is connected by a line. The short/detailed setting changes both modes: Describe output length, and Read output (short gives the key facts in at most 40 words, detailed reads all the text). Interpret Read separately from the Describe-length comparison.

Confirm the export and SUS transcription with Member 3 in the pilot. Both task results in both conditions and both SUS sheets should appear for each pilot participant.
