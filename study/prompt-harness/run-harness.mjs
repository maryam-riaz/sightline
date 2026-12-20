/* global process, console, fetch, URL, performance, setTimeout */
// Run every photo in a folder through /api/describe and record the results.
//
// Usage (from the project root):
//   node study/prompt-harness/run-harness.mjs <base-url> [photos-dir] [--mode describe|read] [--detail short|detailed|both] [--photos r03,r05] [--version v0.2]
//
// Example:
//   node study/prompt-harness/run-harness.mjs https://sightline-steel-eight.vercel.app
//   node study/prompt-harness/run-harness.mjs http://127.0.0.1:3000 --mode read --detail both
//
// --photos r03,r05 (Member 2): only these photos, to finish a run that stopped part way without repeating
// the requests that worked. A photo is named in full ("r03-medicine-box.jpeg") or by its start up to the
// first "-" ("r03"). Results get "_some-photos" in their file name. Only Detailed: --detail detailed.
//
// --mode read (Member 2): photos come from study/prompt-harness/photos/read/ by default, results are saved
// as results/read-<version>_<detail>_<time>, and the table shows what the text is on, the text, its word
// count and which markers ([cut off], [more]) the model used, in which spelling. Default mode: describe.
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
const mode = flag('mode', 'describe');
const runs = Math.max(1, Number(flag('runs', '1')) || 1); // repeat the whole photo set; times are pooled
let version = flag('version', null);
const photosArg = flag('photos', null);
const defaultPhotos = mode === 'read' ? 'study/prompt-harness/photos/read' : 'study/prompt-harness/photos';
const [baseUrl, photosDir = defaultPhotos] = args;

if (!baseUrl || !['short', 'detailed', 'both'].includes(detailArg) || !['describe', 'read'].includes(mode)) {
  console.error('Usage: node run-harness.mjs <base-url> [photos-dir] [--mode describe|read] [--detail short|detailed|both] [--photos r03,r05] [--runs 3] [--version v0.2]');
  process.exit(1);
}
const details = detailArg === 'both' ? ['short', 'detailed'] : [detailArg];

// Prompt version: read it from the source so results cannot be filed under the wrong one.
if (!version) {
  try {
    if (mode === 'read') {
      const src = await readFile('api/_lib/prompts.read.ts', 'utf8');
      version = /READ_PROMPT_VERSION\s*=\s*'([^']+)'/.exec(src)?.[1] ?? 'unknown';
    } else {
      const src = await readFile('api/_lib/prompts.describe.ts', 'utf8').catch(() => readFile('api/_lib/prompts.ts', 'utf8'));
      version = /DESCRIBE_PROMPT_VERSION\s*=\s*'([^']+)'/.exec(src)?.[1] ?? /PROMPT_VERSION\s*=\s*'([^']+)'/.exec(src)?.[1] ?? 'unknown';
    }
  } catch {
    version = 'unknown';
  }
}

// ---------- photos ----------
const allFiles = (await readdir(photosDir))
  .filter((f) => ['.jpg', '.jpeg'].includes(extname(f).toLowerCase()))
  .sort();
// --photos: a full name, the name without its extension, or its start up to "-" or "_" ("r03").
const picks = photosArg ? photosArg.split(',').map((p) => p.trim().toLowerCase()).filter(Boolean) : null;
const isPick = (file, pick) => {
  const name = file.toLowerCase();
  return name === pick || name.slice(0, -extname(name).length) === pick || name.startsWith(`${pick}-`) || name.startsWith(`${pick}_`);
};
const unknownPicks = picks ? picks.filter((p) => !allFiles.some((f) => isPick(f, p))) : [];
if (unknownPicks.length > 0) {
  console.error(`--photos: no photo matches ${unknownPicks.join(', ')} in ${photosDir}.\nPhotos there: ${allFiles.join(', ')}`);
  process.exit(1);
}
const files = picks ? allFiles.filter((f) => picks.some((p) => isPick(f, p))) : allFiles;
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

// ---------- Read mode: markers ----------
// The same marker rules as parseReadText() in src/ai/format.read.ts (keep the two in step).
// Returns the groups found per marker (as the model spelled them), unexpected [bracket] groups, and the
// number of words left once markers are removed.
function readMarkers(text) {
  const found = { cutOff: [], more: [], unreadable: [], other: [] };
  const rest = (text ?? '').replace(/([[(])([^[\]()]{0,40})([\])])/g, (group, open, inner) => {
    const word = inner.toLowerCase().replace(/[\s_-]+/g, ' ').trim();
    if (/^(text (is )?)?cut ?off( here| text)?\.?$/.test(word)) found.cutOff.push(group);
    else if (/^(there is |and )?more( text)?( below| left)?\.?$/.test(word)) found.more.push(group);
    else if (/^(unreadable|illegible|unclear|\.\.\.|…)/.test(word)) found.unreadable.push(group);
    else if (open === '[') found.other.push(group);
    else return group; // real (parentheses) on the label
    return ' ';
  });
  found.words = rest.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return found;
}

/** Table cell: '' = not used, 'yes' = exact spelling, 'yes ([Cut-off])' = another spelling. */
function markerCell(groups, exact) {
  if (groups.length === 0) return '';
  return groups.every((g) => g === exact) ? 'yes' : `yes (${groups.join(', ')})`;
}

const MAX_SHORT_READ_WORDS = 40;

function checkReadReply(json) {
  const problems = [];
  if (typeof json.summary !== 'string' || json.summary.length === 0) problems.push('empty summary (what the text is on)');
  if (!Array.isArray(json.objects)) problems.push('objects is not a list');
  const hasText = typeof json.text === 'string' && /[\p{L}\p{N}]/u.test(json.text);
  if (!hasText && json.imageIssue == null) problems.push('no text but no imageIssue');
  if (hasText && json.imageIssue === 'no_text_found') problems.push('text with imageIssue no_text_found');
  return problems;
}

/**
 * Read: things worth knowing that don't make a reply invalid. Objects are ignored in Read mode (the app
 * never speaks them, and since read-v0.3 the server drops them), so they are a warning, not a failure.
 */
function readWarnings(json) {
  const n = Array.isArray(json.objects) ? json.objects.length : 0;
  return n > 0 ? [`${n} object${n === 1 ? '' : 's'} returned, ignored`] : [];
}

// ---------- checks on one reply ----------
function checkReply(json, detail) {
  if (mode === 'read') return checkReadReply(json);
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
  const body = { image: image.toString('base64'), mode, detail, requestId: `h_${randomUUID().slice(0, 8)}` };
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
console.log(`Prompt ${mode}-${version} | ${files.length} photos${picks ? ` (--photos: ${files.join(', ')})` : ''} | detail: ${details.join(', ')} | runs: ${runs} | ${baseUrl}\n`);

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
        const warnings = mode === 'read' ? readWarnings(r.json) : [];
        row = { run, file, detail, ok: problems.length === 0, clientMs: r.clientMs, modelMs: r.json.timing?.modelMs ?? null, problems, warnings, promptVersion: r.promptVersion ?? null, reply: r.json };
      } else {
        row = { run, file, detail, ok: false, clientMs: r.clientMs, modelMs: null, problems: [r.error], warnings: [], reply: null };
      }
    } catch (err) {
      row = { run, file, detail, ok: false, clientMs: null, modelMs: null, problems: [err.message], warnings: [], reply: null };
    }
    rows.push(row);
    const mark = row.ok ? (row.warnings.length ? 'OK*' : 'OK ') : 'BAD';
    const readInfo = (r) => {
      const m = readMarkers(r.text);
      const marks = [m.cutOff.length ? '[cut off]' : '', m.more.length ? '[more]' : ''].filter(Boolean).join(' ');
      return `${r.summary} | ${(r.text ?? '(no text)').replace(/\s+/g, ' ').slice(0, 60)}${marks ? ` | ${marks}` : ''}`;
    };
    const info = row.reply ? (mode === 'read' ? readInfo(row.reply) : row.reply.summary) : row.problems.join('; ');
    console.log(`${mark} ${file.padEnd(28)} ${String(row.clientMs ?? '-').padStart(5)} ms  ${info}`);
  }
  const thisRun = rows.slice(runStart).filter((r) => r.ok).map((r) => r.clientMs);
  perRunMedians.push(median(thisRun));
  if (runs > 1) console.log(`run ${run} median: ${median(thisRun)} ms\n`);
  }

  // Which prompt did the SERVER really run? (The local file can be newer than what is deployed.)
  let runVersion = version;
  // The server reports e.g. "describe-v0.2+read-v0.2": only this mode's part matters here.
  const modePart = (v) => new RegExp(`${mode}-([^+]+)`).exec(v)?.[1] ?? v;
  const seen = [...new Set(rows.map((r) => r.promptVersion).filter(Boolean).map(modePart))];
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
    mode,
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
    onlyPhotos: picks ? files : null, // --photos: this file covers only these photos
  };
  console.log(`\n[${detail}] valid ${summary.valid}/${summary.photos} | median ${med} ms (model ${summary.medianModelMs} ms) | p90 ${summary.p90ClientMs} ms${runs > 1 ? ` | per-run medians ${perRunMedians.join(', ')} ms` : ''} | target < ${TARGET_MEDIAN_MS} ms: ${summary.targetMet ? 'MET' : 'NOT MET'}\n`);

  // Read: how reliably the model used the markers, over all valid replies of every run.
  let markerLine = '';
  if (mode === 'read') {
    const marks = valid.map((r) => readMarkers(r.reply.text));
    const count = (pick) => marks.filter(pick).length;
    summary.markers = {
      cutOff: count((m) => m.cutOff.length > 0),
      more: count((m) => m.more.length > 0),
      otherSpelling: count((m) => m.cutOff.some((g) => g !== '[cut off]') || m.more.some((g) => g !== '[more]')),
      unexpectedBrackets: count((m) => m.other.length > 0),
      overMaxWords: detail === 'short' ? count((m) => m.words > MAX_SHORT_READ_WORDS) : null,
    };
    summary.withObjects = valid.filter((r) => r.warnings.length > 0).length;
    const k = summary.markers;
    markerLine = `Markers in ${valid.length} valid replies: [cut off] ${k.cutOff}, [more] ${k.more}, another spelling ${k.otherSpelling}, unexpected [brackets] ${k.unexpectedBrackets}${detail === 'short' ? `, over ${MAX_SHORT_READ_WORDS} words ${k.overMaxWords}` : ''}. Objects returned (warning): ${summary.withObjects}.`;
    console.log(`[${detail}] ${markerLine}\n`);
  }

  const prefix = mode === 'read' ? 'read-' : '';
  const base = `study/prompt-harness/results/${prefix}${runVersion}_${detail}_${stamp}${picks ? '_some-photos' : ''}`;
  await writeFile(`${base}.json`, JSON.stringify({ summary, rows }, null, 2));

  // Markdown table you can paste into the harness README. Fill in the last column by hand.
  const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
  const problemNote = (r) =>
    (r.problems.length ? ' [PROBLEM: ' + r.problems.join('; ') + ']' : '') +
    (r.warnings?.length ? ' [WARNING: ' + r.warnings.join('; ') + ']' : '');
  const firstRun = rows.filter((r) => r.run === 1);
  const table =
    mode === 'read'
      ? [
          '| Photo | Valid | Total ms | Image issue | Conf. | On (summary) | Words | [cut off] | [more] | Other brackets | Text | Text correct? |',
          '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
          ...firstRun.map((r) => {
            const m = readMarkers(r.reply?.text);
            const words = r.reply ? `${m.words}${detail === 'short' && m.words > MAX_SHORT_READ_WORDS ? ' (over 40)' : ''}` : '';
            const text = r.reply?.text == null ? '' : cell(r.reply.text).slice(0, 200);
            return `| ${basename(r.file)} | ${r.ok ? 'yes' : 'NO'} | ${r.clientMs ?? ''} | ${r.reply?.imageIssue ?? ''} | ${r.reply?.confidence ?? ''} | ${cell(r.reply?.summary)}${problemNote(r)} | ${words} | ${markerCell(m.cutOff, '[cut off]')} | ${markerCell(m.more, '[more]')} | ${cell(m.other.join(' '))} | ${text} |  |`;
          }),
        ]
      : [
          '| Photo | Valid | Total ms | Image issue | Conf. | Summary | Objects (name @ clock, distance) | Directions make sense? |',
          '| --- | --- | --- | --- | --- | --- | --- | --- |',
          ...firstRun.map((r) => {
            const objs = r.reply ? r.reply.objects.map((o) => `${o.name} @ ${o.direction}, ${o.distance}`).join('; ') : '';
            const sum = (r.reply ? r.reply.summary : '') + problemNote(r);
            return `| ${basename(r.file)} | ${r.ok ? 'yes' : 'NO'} | ${r.clientMs ?? ''} | ${r.reply?.imageIssue ?? ''} | ${r.reply?.confidence ?? ''} | ${sum} | ${objs} |  |`;
          }),
        ];
  const md = [
    `## Prompt ${prefix}${runVersion}, ${detail} (${summary.when.slice(0, 10)})`,
    '',
    `Valid ${summary.valid}/${summary.photos}. Median ${med} ms (model ${summary.medianModelMs} ms), p90 ${summary.p90ClientMs} ms. Runs: ${runs}${runs > 1 ? ` (per-run medians: ${perRunMedians.join(', ')} ms; table below = run 1)` : ''}.`,
    ...(picks ? ['', `Only the photos chosen with --photos: ${files.join(', ')}. Combine with the earlier results file of this run.`] : []),
    ...(markerLine ? ['', markerLine] : []),
    '',
    ...table,
    '',
  ].join('\n');
  await writeFile(`${base}.md`, md);
  console.log(`Saved ${base}.json and .md`);
}