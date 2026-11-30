/* global process, console, fetch, URL, performance */
// Send ONE photo to a running Sightline backend and print the result.
// Usage:
//   node study/prompt-harness/describe-one.mjs <base-url> <photo.jpg> [describe|read] [short|detailed]
// Example:
//   node study/prompt-harness/describe-one.mjs https://sightline-xxxx.vercel.app desk.jpg describe short
//
// The photo should be about 768 px wide (like the app sends). A full phone photo is too big
// for Vercel (4.5 MB request limit), so resize it first (Paint: Resize > Pixels > 768).
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const [baseUrl, photoPath, mode = 'describe', detail = 'short'] = process.argv.slice(2);
if (!baseUrl || !photoPath) {
  console.error('Usage: node describe-one.mjs <base-url> <photo.jpg> [describe|read] [short|detailed]');
  process.exit(1);
}

const bytes = await readFile(photoPath);
if (bytes.length > 3_000_000) {
  console.warn(`Warning: photo is ${(bytes.length / 1e6).toFixed(1)} MB. Resize it to ~768 px wide first.`);
}

const body = {
  image: bytes.toString('base64'), // no "data:image/jpeg;base64," prefix
  mode,
  detail,
  requestId: `r_${randomUUID().slice(0, 10)}`,
};

const started = performance.now();
const res = await fetch(new URL('/api/describe', baseUrl), {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});
const clientMs = Math.round(performance.now() - started);

const text = await res.text();
let json;
try {
  json = JSON.parse(text);
} catch {
  console.log(`HTTP ${res.status} (not JSON). First 300 characters:\n${text.slice(0, 300)}`);
  process.exit(1);
}

console.log(`HTTP ${res.status}, ${clientMs} ms in total (model: ${json.timing?.modelMs ?? '?'} ms)`);
console.log(JSON.stringify(json, null, 2));
