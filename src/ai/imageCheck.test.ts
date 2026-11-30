import { describe, expect, it } from 'vitest';
import { checkFrame } from './imageCheck.js';

describe('checkFrame', () => {
  it('does not block when the camera has no frame yet', () => {
    const notReady = { videoWidth: 0, videoHeight: 0, readyState: 0 } as unknown as HTMLVideoElement;
    expect(checkFrame(notReady)).toEqual({ issue: null });
  });

  it('does not block when reading the frame fails', () => {
    // No document in the test environment, so drawing throws: the check must fail open.
    const video = { videoWidth: 640, videoHeight: 480, readyState: 4 } as unknown as HTMLVideoElement;
    expect(checkFrame(video)).toEqual({ issue: null });
  });
});