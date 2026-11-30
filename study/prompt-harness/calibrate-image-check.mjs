/* global process, console */
// Measure brightness and sharpness of the test photos and suggest thresholds for imageCheck.ts.
// Sends no requests. Uses the SAME maths as the app (src/ai/imageMetrics.ts).
//
// Usage (from the project root; Node 22 needs the flag to import a .ts file):
//   node --experimental-strip-types study/prompt-harness/calibrate-image-check.mjs \
//        --dark 3.jpeg,14.jpeg --blurry 5.jpeg [--results study/prompt-harness/results/<file>.json] [photos-dir]
//
// --dark / --blurry   file names YOU judge too dark / too blurry to describe usefully (lens covered, lights off, shaky shot).
//                     A dim room that Gemini can still describe is NOT "dark" here. Everything else counts as fine.
// --results           a harness .json file, to show next to each photo what Gemini put in imageIssue
//
// Needs: npm i --no-save sharp
import { readFile, readdir } from 'node:fs/promises';
import { join, extname } from 'node:path';
import sharp from 'sharp';
import { analyzeRgba, assessMetrics, CHECK_WIDTH, THRESHOLDS } from '../../src/ai/imageMetrics.ts';

// ---------- arguments ----------
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return null;
  const value = args[i + 1];
  args.splice(i, 2);
  return value ?? null;
};
const list = (s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []);
const darkNames = new Set(list(flag('dark')));
const blurryNames = new Set(list(flag('blurry')));
const resultsPath = flag('results');
const photosDir = args[0] ?? 'study/prompt-harness/photos';

const files = (await readdir(photosDir)).filter((f) => ['.jpg', '.jpeg'].includes(extname(f).toLowerCase())).sort();
if (files.length === 0) {
  console.error(`No .jpg files in ${photosDir}`);
  process.exit(1);
}
for (const name of [...darkNames, ...blurryNames]) {
  if (!files.includes(name)) console.warn(`Warning: "${name}" is not in ${photosDir}`);
}

// What Gemini said about each photo (optional).
const geminiIssue = new Map();
if (resultsPath) {
  const { rows } = JSON.parse(await readFile(resultsPath, 'utf8'));
  for (const r of rows) {
    const issue = r.reply?.imageIssue;
    const seen = geminiIssue.get(r.file) ?? [];
    seen.push(issue ?? '-');
    geminiIssue.set(r.file, seen);
  }
}

// ---------- measure ----------
// Same steps as the app: resize to 768 px wide and JPEG 0.7 (what is uploaded), then a small check image.
const rows = [];
for (const file of files) {
  const original = await readFile(join(photosDir, file));
  const uploaded = await sharp(original).rotate().resize({ width: 768, withoutEnlargement: true }).jpeg({ quality: 70 }).toBuffer();
  const { data, info } = await sharp(uploaded)
    .resize({ width: CHECK_WIDTH })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const m = analyzeRgba(data, info.width, info.height);
  rows.push({ file, ...m, dark: darkNames.has(file), blurry: blurryNames.has(file), verdict: assessMetrics(m) });
}

const label = (r) => [r.dark ? 'DARK' : '', r.blurry ? 'BLURRY' : ''].filter(Boolean).join('+') || 'ok';
console.log(`\nPhotos measured at ${CHECK_WIDTH} px wide (same steps as the app)\n`);
console.log('photo'.padEnd(34) + 'label'.padEnd(12) + 'mean'.padStart(7) + 'p95'.padStart(7) + 'sharp'.padStart(10) + '  app would say'.padEnd(16) + (resultsPath ? 'Gemini imageIssue' : ''));
for (const r of [...rows].sort((a, b) => a.meanLuma - b.meanLuma)) {
  const g = resultsPath ? [...new Set(geminiIssue.get(r.file) ?? ['?'])].join('/') : '';
  console.log(r.file.padEnd(34) + label(r).padEnd(12) + r.meanLuma.toFixed(0).padStart(7) + String(r.p95Luma).padStart(7) + r.sharpness.toFixed(0).padStart(10) + ('  ' + (r.verdict ?? 'fine')).padEnd(16) + g);
}

// ---------- suggest thresholds ----------
// A threshold blocks the upload, and wrongly blocking a good photo is worse than letting a bad one through
// (Gemini still reports imageIssue). So the threshold sits one third of the way from the bad photos to the good ones.
function suggest(title, key, bad, good, geometric) {
  console.log(`\n${title}`);
  if (bad.length === 0) {
    console.log('  No photos labelled. Use --dark / --blurry with the names of real examples.');
    return;
  }
  const maxBad = Math.max(...bad.map((r) => r[key]));
  const minGood = Math.min(...good.map((r) => r[key]));
  console.log(`  highest value among labelled photos: ${maxBad.toFixed(1)}   lowest value among the rest: ${minGood.toFixed(1)}`);
  if (maxBad >= minGood) {
    const overlap = good.filter((r) => r[key] <= maxBad).map((r) => r.file);
    console.log(`  NO CLEAN SPLIT: these "ok" photos score as low as the bad ones: ${overlap.join(', ')}`);
    console.log('  Check the labels, or take more clear examples before choosing a threshold.');
    return;
  }
  const t = geometric
    ? Math.exp(Math.log(Math.max(maxBad, 1e-6)) + (Math.log(minGood) - Math.log(Math.max(maxBad, 1e-6))) / 3)
    : maxBad + (minGood - maxBad) / 3;
  console.log(`  suggested threshold: ${t.toFixed(1)}   (gap between the groups: ${(minGood / Math.max(maxBad, 1e-6)).toFixed(1)}x)`);
  console.log(`  with only ${bad.length} labelled example(s) this is a rough start: take more dark and blurry photos to confirm it.`);
}
suggest('TOO DARK (meanLuma below the threshold)', 'meanLuma', rows.filter((r) => r.dark), rows.filter((r) => !r.dark), false);
// Dim photos are skipped by the blur check, so they are left out of the blur comparison too.
suggest(`TOO BLURRY (sharpness below the threshold; only photos with mean brightness >= ${THRESHOLDS.blurCheckMinMean})`, 'sharpness', rows.filter((r) => r.blurry && r.meanLuma >= THRESHOLDS.blurCheckMinMean), rows.filter((r) => !r.blurry && !r.dark && r.meanLuma >= THRESHOLDS.blurCheckMinMean), true);
console.log('\nNote: a plain blank wall also scores low on sharpness. Treat "blurry" advice as "may be blurry".');

// ---------- what the current thresholds do ----------
const blocked = rows.filter((r) => r.verdict);
const missed = rows.filter((r) => !r.verdict && (r.dark || r.blurry));
const wrong = rows.filter((r) => r.verdict && !r.dark && !r.blurry);
console.log(`\nCurrent thresholds (src/ai/imageMetrics.ts): dark if mean < ${THRESHOLDS.darkMeanBelow} and p95 < ${THRESHOLDS.darkP95Below}; blurry if mean >= ${THRESHOLDS.blurCheckMinMean} and sharpness < ${THRESHOLDS.blurSharpnessBelow}`);
console.log(`  blocked: ${blocked.length} of ${rows.length}`);
console.log(`  FALSE ALARMS (blocked but you did not label them bad): ${wrong.length ? wrong.map((r) => r.file).join(', ') : 'none'}`);
console.log(`  MISSED (labelled bad but not blocked): ${missed.length ? missed.map((r) => r.file).join(', ') : 'none'}`);
