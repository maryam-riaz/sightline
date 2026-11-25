/**
 * On-device image check BEFORE uploading. Owner: Member 1 (reviewed by Member 3: it sits in the capture path).
 *
 * HCI point (Nielsen #5, error prevention): if the photo is obviously too dark or blurry,
 * tell the user instantly instead of waiting ~2 s for the AI to say the same thing.
 * Also saves API quota.
 *
 * STATUS: STUB. Always says the frame is fine.
 *
 * TODO (Member 1):
 *  [ ] draw the video frame into a small canvas (e.g. 64×64) and read pixels with getImageData
 *  [ ] brightness: mean luminance (0.299R + 0.587G + 0.114B). Below a threshold → 'too_dark'
 *  [ ] blur: variance of a simple Laplacian (edge strength) on the grey image. Low → 'blurry'
 *  [ ] pick thresholds from the prompt-harness photos (record them in DECISIONS.md)
 *  [ ] keep it fast (< 20 ms) and log the measured values: log.debug('capture.start', { brightness, sharpness })
 *  [ ] unit-test the maths on tiny hand-made pixel arrays (no browser needed)
 */
import type { ImageIssue } from '../../shared/schemas';

export interface FrameCheck {
  issue: ImageIssue; // null = fine, go ahead and upload
  brightness?: number; // 0–255
  sharpness?: number;
}

export function checkFrame(_video: HTMLVideoElement): FrameCheck {
  return { issue: null };
}
