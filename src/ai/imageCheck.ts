/**
 * On-device image check BEFORE uploading. Owner: Member 1 (reviewed by Member 3: it sits in the capture path).
 *
 * HCI point (Nielsen #5, error prevention): if the photo is obviously too dark or blurry,
 * tell the user instantly instead of waiting ~2 s for the AI to say the same thing.
 * Also saves API quota.
 *
 * The maths and the thresholds live in imageMetrics.ts (pure, unit-tested, shared with the calibration script).
 * This file only draws the live video frame onto a small canvas and reads its pixels.
 *
 * It must never stop a capture by mistake, so every doubt returns { issue: null } and the photo is uploaded:
 * camera not ready, no canvas, any exception.
 */
import type { ImageIssue } from '../../shared/schemas';
import { log } from '../lib/logger';
import { analyzeRgba, assessMetrics, CHECK_WIDTH } from './imageMetrics';

export interface FrameCheck {
  issue: ImageIssue; // null = fine, go ahead and upload
  brightness?: number; // 0–255
  sharpness?: number;
}

// One canvas, reused: checkFrame runs on every capture and should not create garbage.
let canvas: HTMLCanvasElement | null = null;

export function checkFrame(video: HTMLVideoElement): FrameCheck {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  // No frame yet (camera still starting, or not available): nothing to measure, do not block.
  if (!vw || !vh || video.readyState < 2) return { issue: null };

  try {
    const width = CHECK_WIDTH;
    const height = Math.max(3, Math.round((width * vh) / vw));
    canvas ??= document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { issue: null };

    const started = performance.now();
    ctx.drawImage(video, 0, 0, width, height);
    const { data } = ctx.getImageData(0, 0, width, height);
    const metrics = analyzeRgba(data, width, height);
    const issue = assessMetrics(metrics);

    const brightness = Math.round(metrics.meanLuma);
    const sharpness = Math.round(metrics.sharpness);
    // 'capture.start' is the event name the original stub suggested (LogEventName is a fixed list in logger.ts).
    log.debug('capture.start', {
      check: 'image',
      issue,
      brightness,
      p95: metrics.p95Luma,
      sharpness,
      ms: Math.round(performance.now() - started),
    });
    return { issue, brightness, sharpness };
  } catch (e) {
    log.info('capture.start', { check: 'image', skipped: true, message: (e as Error).message });
    return { issue: null };
  }
}