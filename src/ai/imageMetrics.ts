/**
 * Brightness and sharpness of a small photo, as plain numbers. Owner: Member 1.
 *
 * Pure maths with no imports, so it can be unit-tested without a camera or a canvas.
 * imageCheck.ts draws the captured photo onto a small canvas and passes the pixels in here;
 * study/prompt-harness/calibrate-image-check.mjs runs the same code on the test photos
 * to pick the thresholds.
 */

export interface ImageMetrics {
  /** Average brightness, 0 (black) to 255 (white). */
  meanLuma: number;
  /** Brightness that 95% of pixels are at or below. Tells "dark room with one lamp" from "all dark". */
  p95Luma: number;
  /** Variance of the Laplacian (edge strength). Higher = sharper. Blurry photos have low values. */
  sharpness: number;
}

/** Width of the small canvas the check runs on. Keep calibration and the app on the same value. */
export const CHECK_WIDTH = 256;

/** Grey value (0-255) of every pixel, from RGBA data (4 numbers per pixel). */
export function toLuma(
  rgba: ArrayLike<number>,
  width: number,
  height: number,
): Float32Array {
  const pixels = width * height;
  if (rgba.length !== pixels * 4) {
    throw new Error(`Expected ${pixels * 4} values for ${width}x${height} RGBA, got ${rgba.length}`);
  }
  const luma = new Float32Array(pixels);
  for (let i = 0; i < pixels; i++) {
    const r = rgba[i * 4] ?? 0;
    const g = rgba[i * 4 + 1] ?? 0;
    const b = rgba[i * 4 + 2] ?? 0;
    luma[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
  return luma;
}

export function meanOf(luma: Float32Array): number {
  if (luma.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < luma.length; i++) sum += luma[i] ?? 0;
  return sum / luma.length;
}

/** Value that `p` percent (0-100) of the pixels are at or below. */
export function percentileOf(luma: Float32Array, p: number): number {
  if (luma.length === 0) return 0;
  const histogram = new Array<number>(256).fill(0);
  for (let i = 0; i < luma.length; i++) {
    const bin = Math.min(255, Math.max(0, Math.round(luma[i] ?? 0)));
    histogram[bin] = (histogram[bin] ?? 0) + 1;
  }
  const target = (p / 100) * luma.length;
  let seen = 0;
  for (let bin = 0; bin < 256; bin++) {
    seen += histogram[bin] ?? 0;
    if (seen >= target) return bin;
  }
  return 255;
}

/**
 * Variance of the Laplacian: how strong the edges are. A flat blank wall also scores low,
 * so a low value means "possibly blurry", not proof.
 */
export function sharpnessOf(luma: Float32Array, width: number, height: number): number {
  if (width < 3 || height < 3) return 0;
  let sum = 0;
  let sumSquares = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const laplacian =
        4 * (luma[i] ?? 0) -
        (luma[i - 1] ?? 0) -
        (luma[i + 1] ?? 0) -
        (luma[i - width] ?? 0) -
        (luma[i + width] ?? 0);
      sum += laplacian;
      sumSquares += laplacian * laplacian;
      count++;
    }
  }
  const mean = sum / count;
  return sumSquares / count - mean * mean;
}

export function analyzeRgba(
  rgba: ArrayLike<number>,
  width: number,
  height: number,
): ImageMetrics {
  const luma = toLuma(rgba, width, height);
  return {
    meanLuma: meanOf(luma),
    p95Luma: percentileOf(luma, 95),
    sharpness: sharpnessOf(luma, width, height),
  };
}

/**
 * Thresholds for the on-device check. PROVISIONAL: set from 20 test photos (see study/prompt-harness/README.md
 * and DECISIONS.md). Confirmed on one covered-lens photo and one lights-off photo; take a few more to firm them up.
 *
 * A threshold blocks the upload, and wrongly blocking a good photo is worse than letting a bad one through
 * (Gemini still reports imageIssue), so the values are deliberately cautious.
 */
export const THRESHOLDS = {
  /** Blocked as too dark only if BOTH are true (almost black). Lights-off photo: mean 8, p95 19. Darkest photo Gemini still described well: mean 9, p95 28. */
  darkMeanBelow: 10,
  darkP95Below: 24,
  /** Below this average brightness the blur check is skipped: dim photos have weak edges whatever the focus. */
  blurCheckMinMean: 30,
  /** Blurry if sharpness is below this. Blurry test photo: 19, covered lens: 3. Sharpest-looking "plain" photo that was fine: 56. */
  blurSharpnessBelow: 27,
} as const;

/** What the on-device check should say about these measurements: null = fine, upload it. */
export function assessMetrics(m: ImageMetrics): 'too_dark' | 'blurry' | null {
  if (m.meanLuma < THRESHOLDS.darkMeanBelow && m.p95Luma < THRESHOLDS.darkP95Below) return 'too_dark';
  if (m.meanLuma >= THRESHOLDS.blurCheckMinMean && m.sharpness < THRESHOLDS.blurSharpnessBelow) return 'blurry';
  return null;
}