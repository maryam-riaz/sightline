import { describe, expect, it } from 'vitest';
import {
  analyzeRgba,
  assessMetrics,
  meanOf,
  percentileOf,
  sharpnessOf,
  THRESHOLDS,
  toLuma,
} from './imageMetrics.js';

/** width x height RGBA image where every pixel is the same grey. */
function flat(width: number, height: number, grey: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = grey;
    data[i * 4 + 1] = grey;
    data[i * 4 + 2] = grey;
    data[i * 4 + 3] = 255;
  }
  return data;
}

/** Black/white checkerboard with squares of `size` pixels. */
function checkerboard(width: number, height: number, size: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = (Math.floor(x / size) + Math.floor(y / size)) % 2 === 0 ? 255 : 0;
      const i = (y * width + x) * 4;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  return data;
}

/** Cheap blur: average of each pixel and its 4 neighbours, repeated. */
function blur(rgba: Uint8ClampedArray, width: number, height: number, passes: number): Uint8ClampedArray {
  let luma = toLuma(rgba, width, height);
  for (let p = 0; p < passes; p++) {
    const next = new Float32Array(luma.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const at = (xx: number, yy: number) =>
          luma[Math.min(height - 1, Math.max(0, yy)) * width + Math.min(width - 1, Math.max(0, xx))] ?? 0;
        next[y * width + x] = (at(x, y) + at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) / 5;
      }
    }
    luma = next;
  }
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < luma.length; i++) {
    const v = luma[i] ?? 0;
    out[i * 4] = v;
    out[i * 4 + 1] = v;
    out[i * 4 + 2] = v;
    out[i * 4 + 3] = 255;
  }
  return out;
}

describe('toLuma', () => {
  it('weights green most and blue least', () => {
    const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255]);
    const luma = toLuma(rgba, 3, 1);
    expect(luma[0]).toBeCloseTo(76.245, 2);
    expect(luma[1]).toBeCloseTo(149.685, 2);
    expect(luma[2]).toBeCloseTo(29.07, 2);
  });

  it('rejects data of the wrong length', () => {
    expect(() => toLuma(new Uint8ClampedArray(10), 2, 2)).toThrow();
  });
});

describe('brightness', () => {
  it('is 0 for black and 255 for white', () => {
    expect(analyzeRgba(flat(8, 8, 0), 8, 8).meanLuma).toBe(0);
    expect(analyzeRgba(flat(8, 8, 255), 8, 8).meanLuma).toBeCloseTo(255, 3);
  });

  it('is about half for a black and white checkerboard', () => {
    expect(meanOf(toLuma(checkerboard(16, 16, 2), 16, 16))).toBeCloseTo(127.5, 1);
  });

  it('p95 is the bright spot of a mostly dark image', () => {
    const luma = new Float32Array(100).fill(10);
    for (let i = 0; i < 10; i++) luma[i] = 250;
    expect(percentileOf(luma, 95)).toBe(250);
    expect(percentileOf(luma, 50)).toBe(10);
  });

  it('handles an empty image', () => {
    expect(meanOf(new Float32Array(0))).toBe(0);
    expect(percentileOf(new Float32Array(0), 95)).toBe(0);
  });
});

describe('sharpness', () => {
  it('is 0 for a flat image', () => {
    expect(analyzeRgba(flat(32, 32, 120), 32, 32).sharpness).toBe(0);
  });

  it('is high for hard edges and drops when the image is blurred', () => {
    const sharp = checkerboard(64, 64, 4);
    const soft = blur(sharp, 64, 64, 3);
    const softer = blur(sharp, 64, 64, 8);
    const s0 = analyzeRgba(sharp, 64, 64).sharpness;
    const s1 = analyzeRgba(soft, 64, 64).sharpness;
    const s2 = analyzeRgba(softer, 64, 64).sharpness;
    expect(s0).toBeGreaterThan(s1);
    expect(s1).toBeGreaterThan(s2);
    expect(s0).toBeGreaterThan(1000);
  });

  it('returns 0 for an image too small to measure', () => {
    expect(sharpnessOf(new Float32Array(4), 2, 2)).toBe(0);
  });
});

describe('assessMetrics (values measured on the test photos)', () => {
  const m = (meanLuma: number, p95Luma: number, sharpness: number) => ({ meanLuma, p95Luma, sharpness });

  it('lets through photos Gemini described well, even the dim ones', () => {
    expect(assessMetrics(m(9, 28, 186))).toBeNull(); // night garden, mean 9
    expect(assessMetrics(m(11, 34, 5))).toBeNull(); // dark doorway: weak edges only because it is dim
    expect(assessMetrics(m(40, 70, 49))).toBeNull(); // dark bedroom
    expect(assessMetrics(m(102, 150, 56))).toBeNull(); // plain corridor, the lowest sharpness among the good photos
    expect(assessMetrics(m(118, 251, 714))).toBeNull();
  });

  it('flags the blurry photo', () => {
    expect(assessMetrics(m(136, 184, 19))).toBe('blurry');
  });

  it('flags an almost black image as too dark', () => {
    expect(assessMetrics(m(2, 5, 1))).toBe('too_dark'); // lens covered
    expect(assessMetrics(m(5, 19, 3))).toBe('too_dark');
  });

  it('needs both mean and p95 to be low to call it too dark (one bright lamp is enough to describe)', () => {
    expect(assessMetrics(m(4, 120, 300))).toBeNull();
  });

  it('checks darkness before blur and skips the blur check for dim photos', () => {
    expect(assessMetrics(m(3, 8, 0))).toBe('too_dark');
    expect(assessMetrics(m(THRESHOLDS.blurCheckMinMean - 1, 90, 1))).toBeNull();
    expect(assessMetrics(m(THRESHOLDS.blurCheckMinMean, 90, THRESHOLDS.blurSharpnessBelow - 1))).toBe('blurry');
    expect(assessMetrics(m(THRESHOLDS.blurCheckMinMean, 90, THRESHOLDS.blurSharpnessBelow))).toBeNull();
  });
});