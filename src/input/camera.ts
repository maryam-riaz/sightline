/**
 * Camera access and frame capture. Owner: Member 3 (looks after the camera core piece).
 *
 * STATUS: STUB. startCamera() logs; captureFrame() returns a tiny placeholder JPEG
 * so the whole pipeline (capture → API → speech) can run before the camera works.
 *
 * TODO (Member 3):
 *  [ ] startCamera: navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
 *      attach the stream to the <video> element; log camera.start with the track settings (width/height)
 *  [ ] handle NotAllowedError (permission denied) / NotFoundError: log camera.error and SPEAK a
 *      clear message ("Camera permission is needed. ...")
 *  [ ] captureFrame: draw the video frame onto a canvas scaled to CONFIG.IMAGE_MAX_WIDTH,
 *      canvas.toDataURL('image/jpeg', CONFIG.JPEG_QUALITY), strip the "data:...;base64," prefix
 *  [ ] stopCamera when the page is hidden (visibilitychange) to save battery; restart on return
 *  [ ] remember: the camera only works on HTTPS (or localhost). Use `npm run dev:phone`.
 */
import { CONFIG } from '../../shared/config';
import { log } from '../lib/logger';

// 1×1 grey JPEG, used by the stub so the pipeline has *something* to send.
const PLACEHOLDER_JPEG =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';

export async function startCamera(_video: HTMLVideoElement): Promise<void> {
  log.info('camera.start', { stub: true, maxWidth: CONFIG.IMAGE_MAX_WIDTH });
}

export function stopCamera(): void {
  log.debug('camera.start', { stopped: true, stub: true });
}

/** Returns base64 JPEG (no data: prefix), already resized. */
export async function captureFrame(_video: HTMLVideoElement): Promise<string> {
  log.debug('capture.done', { stub: true, chars: PLACEHOLDER_JPEG.length });
  return PLACEHOLDER_JPEG;
}
