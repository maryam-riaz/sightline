/* global process, console */
// Where does the waiting time go? Reads harness result files and compares slow and fast requests.
// Usage (from the project root, no new requests are sent):
//   node study/prompt-harness/latency-report.mjs study/prompt-harness/results/v0.2_short_*.json
//   (PowerShell does not expand *, so list the .json files by name, or use Get-ChildItem)
//
// total time = model time (Gemini thinking + answering) + overhead (your network, upload, Vercel)
// If the SLOW requests have a big model time, Gemini was slow. If they have a big overhead, it is the network/Vercel.
import { readFile } from 'node:fs/promises';

const SLOW_MS = 6000; // the app's client timeout

const sorted = (xs) => [...xs].sort((a, b) => a - b);
const median = (xs) => {
  if (xs.length === 0) return null;
  const s = sorted(xs);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const pct = (xs, p) => (xs.length ? sorted(xs)[Math.min(xs.length - 1, Math.ceil((p / 100) * xs.length) - 1)] : null);
const fmt = (n) => (n == null ? '-' : `${n} ms`);

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Usage: node latency-report.mjs <results.json> [more.json ...]');
  process.exit(1);
}

for (const file of files) {
  const { summary, rows } = JSON.parse(await readFile(file, 'utf8'));
  const ok = rows.filter((r) => r.ok && r.clientMs != null && r.modelMs != null);
  const times = ok.map((r) => r.clientMs);
  const slow = ok.filter((r) => r.clientMs > SLOW_MS);
  const fast = ok.filter((r) => r.clientMs <= SLOW_MS);
  const overhead = (r) => r.clientMs - r.modelMs;

  console.log(`\n${file}`);
  console.log(`  prompt ${summary.promptVersion}, ${summary.detail}, ${ok.length} valid requests`);
  console.log(`  median ${fmt(median(times))} | p90 ${fmt(pct(times, 90))} | slowest ${fmt(Math.max(...times))}`);
  console.log(`  over ${SLOW_MS / 1000} s: ${slow.length} of ${ok.length} (${Math.round((100 * slow.length) / ok.length)}%)`);

  const runs = [...new Set(ok.map((r) => r.run ?? 1))];
  if (runs.length > 1) {
    console.log(
      '  by run: ' +
        runs
          .map((n) => {
            const rr = ok.filter((r) => (r.run ?? 1) === n);
            return `run ${n}: median ${median(rr.map((r) => r.clientMs))} ms, ${rr.filter((r) => r.clientMs > SLOW_MS).length} slow`;
          })
          .join(' | '),
    );
  }

  console.log(`  fast requests: model ${fmt(median(fast.map((r) => r.modelMs)))}, overhead ${fmt(median(fast.map(overhead)))}`);
  if (slow.length > 0) {
    const slowModel = median(slow.map((r) => r.modelMs));
    const slowOver = median(slow.map(overhead));
    console.log(`  SLOW requests: model ${fmt(slowModel)}, overhead ${fmt(slowOver)}`);
    const fastModel = median(fast.map((r) => r.modelMs)) ?? 0;
    const fastOver = median(fast.map(overhead)) ?? 0;
    const modelGrowth = slowModel - fastModel;
    const overGrowth = slowOver - fastOver;
    console.log(
      '  => ' +
        (modelGrowth >= overGrowth
          ? 'the slow requests are slow inside Gemini (model time grew most).'
          : 'the slow requests are slow outside Gemini (network / upload / Vercel grew most).'),
    );
  }

  // Is it the photo? The same photo being fast in one run and slow in another says it is not.
  const byPhoto = new Map();
  for (const r of ok) byPhoto.set(r.file, [...(byPhoto.get(r.file) ?? []), r.clientMs]);
  const mixed = [...byPhoto.values()].filter((v) => v.length > 1 && Math.max(...v) > SLOW_MS && Math.min(...v) <= SLOW_MS).length;
  const slowPhotos = [...byPhoto.values()].filter((v) => v.length > 1 && Math.max(...v) > SLOW_MS).length;
  if (byPhoto.size && [...byPhoto.values()].some((v) => v.length > 1)) {
    console.log(`  photos that were slow at least once: ${slowPhotos}; of those, also fast in another run: ${mixed}`);
  }
}
