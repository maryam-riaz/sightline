# Prompt test harness (Member 1)

Runs a set of test photos through the real `/api/describe` endpoint and records the answers and the response times, per `PROMPT_VERSION`. Use it every time the describe prompt, the model or the backend changes.

## Photos

Put about 20 test photos in `photos/`: normal rooms, dark, blurry, cluttered desk, door or corridor, product labels, signs, a screen, nothing useful.
Photos must not contain people's faces or private documents (they are sent to Google). Do not commit photos unless the whole team agrees.

## Files

| File | What it does |
| ---- | ------------ |
| `describe-one.mjs` | Sends ONE photo and prints the reply. Quick check that the backend works. |
| `run-harness.mjs` | Sends every photo, checks every reply, writes `results/<version>_<detail>_<time>.json` and `.md`. |
| `latency-report.mjs` | Reads result files (no new requests) and shows whether slow requests were slow inside Gemini or outside it. |
| `results/` | Output of the runs. Commit the `.md` files. |

## How to run

Once: `npm i --no-save sharp` (resizes photos to 768 px, JPEG 0.7, like the app; `--no-save` keeps `package.json` unchanged).

```powershell
node study/prompt-harness/run-harness.mjs https://sightline-steel-eight.vercel.app --detail both --runs 3
node study/prompt-harness/latency-report.mjs study/prompt-harness/results/<file>.json
```

- **Deploy first.** After editing the prompt run `vercel --prod`, or the harness tests the old prompt. The server reports its prompt version in the `x-prompt-version` header and the harness warns if it differs from `api/_lib/prompts.ts`.
- **Rate limit.** The free tier allows 15 requests per minute and 500 per day for the whole project, shared with teammates. The harness waits 6 s between requests and retries once on a 503 or a quota error. Tell the team before a long run.
- **`--runs 3`.** Gemini's speed changes from run to run (the same photos took 2.2 s in one run and 3.7 s in another), so one run is not a reliable measurement. Report the pooled median, the p90 and the share of requests over 6 s.
- The table in each `.md` file shows run 1 only; the `.json` has every run.

## What the script checks on every reply

A non-empty summary, at most 3 objects (short) or 6 (detailed), and every direction a whole number from 1 to 12. The timing is total time as seen from the computer running the script (about 0.7 s of it is network and Vercel; the rest is the model).

## Filling in the quality columns

Open the `.md` file in `results/` and fill the last column, **Directions make sense?**, by hand: yes / no / a short note. Judge it against where things really were when you took the photo. The prompt allows only 10 to 2: 10 = far left edge, 11 = left, 12 = centre, 1 = right, 2 = far right edge.
Also note anything wrong in the summary or the object names (for example, a made-up object). Then copy the counts into the results table below.

## Results per prompt version

| Prompt | Photos | Mode | Valid | Median | p90 | Over 6 s | Notes |
| ------ | ------ | ---- | ----- | ------ | --- | -------- | ----- |
| v0.1 | 17 internet photos, 1 run | short | 17/17 | 2488 ms | 4957 ms | not measured | baseline |
| v0.1 | 17 internet photos, 1 run | detailed | 16/17 | 3882 ms | 5237 ms | not measured | one Gemini 503 |
| v0.2 | 20 internet photos, 1 run | short | 20/20 | 3652 ms | 4584 ms | not measured | |
| v0.2 | 20 internet photos, 1 run | detailed | 20/20 | 3192 ms | 4474 ms | not measured | |
| v0.2 | 20 phone photos, 3 runs | short | 60/60 | 2795 ms | 8869 ms | 20/60 (33%) | per-run medians 5699, 2167, 2114 ms |
| v0.2 | 20 phone photos, 3 runs | detailed | 60/60 | 2290 ms | 9716 ms | 15/60 (25%) | per-run medians 2296, 2243, 2310 ms |

Quality check by hand (reviewing both `.md` files, per photo): directions sensible 14 / 20 · wrong or invented objects 1 (short photo 6 calls the sofa armchairs; short photo 18 also falsely says the box is in hand) · summaries consistent between short and detailed 19 / 20 (photo 6 differs: armchairs vs modular sofa).

## What changed from v0.1 to v0.2

- Directions limited to 10, 11, 12, 1, 2 (a phone camera sees about 70 degrees). In v0.1 about 21 of 90 objects used 9, 3 or 7; in v0.2 none of 58 did.
- Summaries start with the place or thing and never say "you" (v0.1: 9 of 19 did).
- Detailed summary cut from 25 to 18 words, object names 1 to 3 words.

## Findings

- **Quality:** valid JSON in every run, directions inside 10 to 2, neutral wording. The model does set `imageIssue` for some dark and blurry photos but not reliably (it described dark photos as normal in some runs), so the on-device image check (`imageCheck.ts`) is still needed.
- **Consistency:** the same photo can get a different answer between runs and between short and detailed (for example "a row of brown leather armchairs" in one run and "tan modular sofa" in the next). Mention this in the study limitations.
- **Latency:** the medians are under 3 s, but 25 to 33 percent of requests took longer than 6 s, up to 16 s. Fast requests: about 1.2 s model time plus 0.75 s overhead. Slow requests: 7 to 8 s model time with the same overhead, so the delay is inside Gemini. The same photo was fast in one run and slow in another for every photo that was ever slow, so it is not the photo. Likely cause is free-tier load, which we have not tested against a paid tier.

## Decisions and open items

- [ ] Client timeout: speak "taking longer than usual" at 6 s but keep waiting (about 20 s) before giving up. Needs a `shared/config.ts` change (all three approve) and Member 2's error handling.
- [ ] Team to decide: accept the free tier and report median, p90 and share over 6 s, or move to a paid tier (faster and steadier, higher rate limits, no use of photos by Google).
- [x] Fill in the by-hand quality columns above.
- [ ] Rerun the harness on the final portrait phone photos before the study.

Goal before M2: 20/20 valid, wording consistent, median < 3 s (met in the pooled runs; tail latency still open).