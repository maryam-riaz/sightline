/* global process, console, fetch, URL, performance, setTimeout */
// Run every photo in a folder through /api/describe and record the results.
//
// Usage (from the project root):
//   node study/prompt-harness/run-harness.mjs <base-url> [photos-dir] [--detail short|detailed|both] [--version v0.2]
//
// Example:
//   node study/prompt-harness/run-harness.mjs https://sightline-steel-eight.vercel.app
//
// What it does:
//  - sends each .jpg/.jpeg in study/prompt-harness/photos/ (resized to 768 px if sharp is installed)
//  - waits between requests so the free tier (15 requests/minute) is not exceeded
//  - checks every reply: valid fields, at most 3 objects (short) / 6 (detailed), directions 1-12
//  - writes study/prompt-harness/results/<version>_<detail>_<time>.json and .md
//  - prints the median and 90th-percentile times against the 3 s target
//
// Resizing is optional: run `npm i --no-save sharp` once (--no-save keeps package.json unchanged).
// Without sharp, photos bigger than 1.5 MB are refused: resize them to 768 px wide first.
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { join, extname, basename } from 'node:path';
import { randomUUID } from 'node:crypto';

const MIN_GAP_MS = 6000; // free tier = 15 requests/minute (shared with teammates), so go at ~10/minute
const TARGET_MEDIAN_MS = 3000;
const MAX_OBJECTS = { short: 3, detailed: 6 };

// ---------- arguments ----------
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const detailArg = flag('detail', 'short');
const runs = Math.max(1, Number(flag('runs', '1')) || 1); // repeat the whole photo set; times are pooled
let version = flag('version', null);
const [baseUrl, photosDir = 'study/prompt-harness/photos'] = args;

if (!baseUrl || !['short', 'detailed', 'both'].includes(detailArg)) {
  console.error('Usage: node run-harness.mjs <base-url> [photos-dir] [--detail short|detailed|both] [--runs 3] [--version v0.2]');
  process.exit(1);
}
const details = detailArg === 'both' ? ['short', 'detailed'] : [detailArg];

// Prompt version: read it from the source so results cannot be filed under the wrong one.
if (!version) {
  try {
    const src = await readFile('api/_lib/prompts.describe.ts', 'utf8').catch(() => readFile('api/_lib/prompts.ts', 'utf8'));
    version = /DESCRIBE_PROMPT_VERSION\s*=\s*'([^']+)'/.exec(src)?.[1] ?? /PROMPT_VERSION\s*=\s*'([^']+)'/.exec(src)?.[1] ?? 'unknown';
  } catch {
    version = 'unknown';
  }
}

// ---------- photos ----------
const files = (await readdir(photosDir))
  .filter((f) => ['.jpg', '.jpeg'].includes(extname(f).toLowerCase()))
  .sort();
if (files.length === 0) {
  console.error(`No .jpg files found in ${photosDir}`);
  process.exit(1);
}

let sharp = null;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.warn('sharp is not installed: photos are sent as they are (resize them to 768 px wide first).');
}

async function loadPhoto(file) {
  const bytes = await readFile(join(photosDir, file));
  if (sharp) {
    return (await sharp(bytes).rotate().resize({ width: 768, withoutEnlargement: true }).jpeg({ quality: 70 }).toBuffer());
  }
  if (bytes.length > 1_500_000) {
    throw new Error(`${file} is ${(bytes.length / 1e6).toFixed(1)} MB: resize it to 768 px wide, or run: npm i --no-save sharp`);
  }
  return bytes;
}

// ---------- checks on one reply ----------
function checkReply(json, detail) {
  const problems = [];
  if (typeof json.summary !== 'string' || json.summary.length === 0) problems.push('empty summary');
  if (!Array.isArray(json.objects)) problems.push('objects is not a list');
  else {
    if (json.objects.length > MAX_OBJECTS[detail]) problems.push(`${json.objects.length} objects (max ${MAX_OBJECTS[detail]})`);
    for (const o of json.objects) {
      if (!Number.isInteger(o.direction) || o.direction < 1 || o.direction > 12) problems.push(`bad direction for ${o.name}`);
    }
  }
  return problems;
}

const median = (xs) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const percentile = (xs, p) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- one request ----------
async function describe(image, detail) {
  const body = { image: image.toString('base64'), mode: 'describe', detail, requestId: `h_${randomUUID().slice(0, 8)}` };
  for (let attempt = 1; attempt <= 2; attempt++) {
    const started = performance.now();
    let res;
    try {
      res = await fetch(new URL('/api/describe', baseUrl), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (err) {
      return { ok: false, clientMs: Math.round(performance.now() - started), error: `NETWORK: ${err.message}` };
    }
    const clientMs = Math.round(performance.now() - started);
    const json = await res.json().catch(() => null);
    if (res.ok && json) return { ok: true, clientMs, json, promptVersion: res.headers.get('x-prompt-version') };
    const code = json?.error?.code ?? `HTTP ${res.status}`;
    const message = json?.error?.message ?? '';
    // One retry: a temporary Gemini overload (503) after 5 s, or the free-tier quota after 20 s.
    const pause = /503/.test(message) ? 5000 : code === 'RATE_LIMITED' ? 20000 : 0;
    if (attempt === 1 && pause > 0) {
      await sleep(pause);
      continue;
    }
    return { ok: false, clientMs, error: `${code} ${message}`.trim() };
  }
}

// ---------- run ----------
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
await mkdir('study/prompt-harness/results', { recursive: true });
console.log(`Prompt ${version} | ${files.length} photos | detail: ${details.join(', ')} | runs: ${runs} | ${baseUrl}\n`);

for (const detail of details) {
  const rows = [];
  let lastSent = 0;
  const perRunMedians = [];
  for (let run = 1; run <= runs; run++) {
  if (runs > 1) console.log(`--- ${detail}, run ${run} of ${runs} ---`);
  const runStart = rows.length;
  for (const file of files) {
    const wait = MIN_GAP_MS - (Date.now() - lastSent);
    if (wait > 0) await sleep(wait);
    lastSent = Date.now();

    let row;
    try {
      const image = await loadPhoto(file);
      const r = await describe(image, detail);
      if (r.ok) {
        const problems = checkReply(r.json, detail);
        row = { run, file, detail, ok: problems.length === 0, clientMs: r.clientMs, modelMs: r.json.timing?.modelMs ?? null, problems, promptVersion: r.promptVersion ?? null, reply: r.json };
      } else {
        row = { run, file, detail, ok: false, clientMs: r.clientMs, modelMs: null, problems: [r.error], reply: null };
      }
    } catch (err) {
      row = { run, file, detail, ok: false, clientMs: null, modelMs: null, problems: [err.message], reply: null };
    }
    rows.push(row);
    const mark = row.ok ? 'OK ' : 'BAD';
    const info = row.reply ? row.reply.summary : row.problems.join('; ');
    console.log(`${mark} ${file.padEnd(28)} ${String(row.clientMs ?? '-').padStart(5)} ms  ${info}`);
  }
  const thisRun = rows.slice(runStart).filter((r) => r.ok).map((r) => r.clientMs);
  perRunMedians.push(median(thisRun));
  if (runs > 1) console.log(`run ${run} median: ${median(thisRun)} ms\n`);
  }

  // Which prompt did the SERVER really run? (The local file can be newer than what is deployed.)
  let runVersion = version;
  // The server reports e.g. "describe-v0.2+read-v0.1": only the describe part matters here.
  const describePart = (v) => /describe-([^+]+)/.exec(v)?.[1] ?? v;
  const seen = [...new Set(rows.map((r) => r.promptVersion).filter(Boolean).map(describePart))];
  if (seen.length === 0) {
    console.warn('\nWARNING: the server did not report its prompt version. Deploy the latest api/describe.ts (x-prompt-version header).');
  } else if (seen.length > 1 || seen[0] !== version) {
    console.warn(`\nWARNING: the server ran prompt ${seen.join(' + ')} but your local file says ${version}. Did you run "vercel --prod"? Results are saved under the server's version.`);
    runVersion = seen.join('+');
  }

  const valid = rows.filter((r) => r.ok);
  const clientTimes = valid.map((r) => r.clientMs);
  const modelTimes = valid.map((r) => r.modelMs).filter((x) => x != null);
  const med = median(clientTimes);
  const summary = {
    promptVersion: runVersion,
    detail,
    when: new Date().toISOString(),
    photos: rows.length,
    valid: valid.length,
    runs,
    perRunMedianClientMs: perRunMedians,
    medianClientMs: med,
    p90ClientMs: percentile(clientTimes, 90),
    medianModelMs: median(modelTimes),
    targetMet: med != null && med < TARGET_MEDIAN_MS,
  };
  console.log(`\n[${detail}] valid ${summary.valid}/${summary.photos} | median ${med} ms (model ${summary.medianModelMs} ms) | p90 ${summary.p90ClientMs} ms${runs > 1 ? ` | per-run medians ${perRunMedians.join(', ')} ms` : ''} | target < ${TARGET_MEDIAN_MS} ms: ${summary.targetMet ? 'MET' : 'NOT MET'}\n`);

  const base = `study/prompt-harness/results/${runVersion}_${detail}_${stamp}`;
  await writeFile(`${base}.json`, JSON.stringify({ summary, rows }, null, 2));

  // Markdown table you can paste into the harness README. Fill in the last column by hand.
  const md = [
    `## Prompt ${runVersion}, ${detail} (${summary.when.slice(0, 10)})`,
    '',
    `Valid ${summary.valid}/${summary.photos}. Median ${med} ms (model ${summary.medianModelMs} ms), p90 ${summary.p90ClientMs} ms. Runs: ${runs}${runs > 1 ? ` (per-run medians: ${perRunMedians.join(', ')} ms; table below = run 1)` : ''}.`,
    '',
    '| Photo | Valid | Total ms | Image issue | Conf. | Summary | Objects (name @ clock, distance) | Directions make sense? |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.filter((r) => r.run === 1).map((r) => {
      const objs = r.reply ? r.reply.objects.map((o) => `${o.name} @ ${o.direction}, ${o.distance}`).join('; ') : '';
      const sum = (r.reply ? r.reply.summary : '') + (r.problems.length ? ' [PROBLEM: ' + r.problems.join('; ') + ']' : '');
      return `| ${basename(r.file)} | ${r.ok ? 'yes' : 'NO'} | ${r.clientMs ?? ''} | ${r.reply?.imageIssue ?? ''} | ${r.reply?.confidence ?? ''} | ${sum} | ${objs} |  |`;
    }),
    '',
  ].join('\n');
  await writeFile(`${base}.md`, md);
  console.log(`Saved ${base}.json and .md`);
}