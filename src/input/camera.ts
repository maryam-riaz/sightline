/**
 * Camera access and frame capture. Owner: Member 3 (looks after the camera core piece).
 *
 * - startCamera() opens the back camera and attaches it to the <video> element.
 * - captureFrame() grabs the current frame, shrinks it so the LONGER side is at most
 *   CONFIG.IMAGE_MAX_WIDTH (portrait phones too), and returns base64 JPEG without the data: prefix.
 * - Every failure becomes a CameraError with a short sentence the app can SPEAK
 *   (blind users can't see a permission dialog or an error banner).
 * - The camera stops when the tab is hidden (battery, privacy) and restarts when it returns.
 *
 * Browsers only allow speech after the first tap, so App shows camera errors as a caption
 * straight away and speaks them on the first double-tap (which also retries the camera).
 *
 * Remember: the camera only works on HTTPS (or localhost). Use `npm run dev:phone` to test on a phone.
 * Pure helpers (scaledSize, stripDataUrlPrefix, toCameraError) are unit-tested in camera.test.ts.
 */
import { CONFIG } from '../../shared/config';
import { log } from '../lib/logger';

export type CameraErrorCode =
  | 'PERMISSION_DENIED'
  | 'NO_CAMERA'
  | 'CAMERA_BUSY'
  | 'INSECURE_CONTEXT'
  | 'UNSUPPORTED'
  | 'NOT_READY'
  | 'CAPTURE_FAILED'
  | 'UNKNOWN';

/** What the app says for each camera problem: what happened + what to do. */
export const CAMERA_MESSAGES: Record<CameraErrorCode, string> = {
  PERMISSION_DENIED:
    'Camera permission is needed. Allow the camera in your browser settings, then double-tap again.',
  NO_CAMERA: "I can't find a camera on this device.",
  CAMERA_BUSY: 'The camera is being used by another app. Close it, then double-tap again.',
  INSECURE_CONTEXT: 'The camera needs a secure connection. Open the app with an https address.',
  UNSUPPORTED: "This browser can't use the camera. Try Chrome or Safari.",
  NOT_READY: 'The camera is still starting. Please double-tap again.',
  CAPTURE_FAILED: "I couldn't take the picture. Please double-tap again.",
  UNKNOWN: 'Something went wrong with the camera. Please double-tap again.',
};

export class CameraError extends Error {
  readonly code: CameraErrorCode;
  /** Sentence to speak and caption. */
  readonly spoken: string;
  constructor(code: CameraErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'CameraError';
    this.code = code;
    this.spoken = CAMERA_MESSAGES[code];
  }
}

/** Maps a getUserMedia rejection (a DOMException) to a CameraError. */
export function toCameraError(err: unknown): CameraError {
  if (err instanceof CameraError) return err;
  const name = (err as { name?: string } | null)?.name ?? '';
  const message = (err as { message?: string } | null)?.message;
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return new CameraError('PERMISSION_DENIED', message);
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return new CameraError('NO_CAMERA', message);
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return new CameraError('CAMERA_BUSY', message);
    default:
      return new CameraError('UNKNOWN', message ?? String(err));
  }
}

/** Output size with the longer side capped at maxSide, keeping the aspect ratio. Never upscales. */
export function scaledSize(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width, height };
  const scale = maxSide / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** "data:image/jpeg;base64,AAAA" → "AAAA". */
export function stripDataUrlPrefix(dataUrl: string): string {
  const comma = dataUrl.indexOf(',');
  return comma === -1 ? dataUrl : dataUrl.slice(comma + 1);
}

let stream: MediaStream | null = null;
let starting: Promise<void> | null = null;
let canvas: HTMLCanvasElement | null = null;
let visibilityVideo: HTMLVideoElement | null = null;

function isStreamLive(): boolean {
  return !!stream && stream.getVideoTracks().some((t) => t.readyState === 'live');
}

/** True when a frame can be captured right now. */
export function isCameraReady(video: HTMLVideoElement): boolean {
  return (
    !!stream &&
    video.srcObject === stream &&
    !video.paused &&
    !video.ended &&
    video.readyState >= 2 &&
    video.videoWidth > 0 &&
    stream.getVideoTracks().some((track) => track.readyState === 'live' && !track.muted)
  );
}

function waitForFrames(video: HTMLVideoElement, timeoutMs = 3000): Promise<void> {
  if (video.readyState >= 2 && video.videoWidth > 0) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      video.removeEventListener('loadeddata', done);
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    video.addEventListener('loadeddata', done);
  });
}

function resumePlayback(video: HTMLVideoElement) {
  void video.play().catch((e) => log.warn('camera.error', { code: 'PLAY', name: e?.name }));
}

function installVisibilityHandler(video: HTMLVideoElement) {
  visibilityVideo = video;
  if (installVisibilityHandler.done) return;
  // An interruption (e.g. microphone use) may pause playback without ending the track.
  // Try once on pause. A later scan checks actual progress and can restart the stream.
  document.addEventListener(
    'pause',
    (event) => {
      const current = visibilityVideo;
      if (
        current &&
        event.target === current &&
        !document.hidden &&
        current.paused &&
        current.srcObject === stream &&
        isStreamLive()
      ) {
        resumePlayback(current);
      }
    },
    true,
  );
  installVisibilityHandler.done = true;
  document.addEventListener('visibilitychange', () => {
    if (!visibilityVideo) return;
    if (document.hidden) {
      stopCamera('hidden');
    } else {
      startCamera(visibilityVideo).catch((e) =>
        log.warn('camera.error', { code: toCameraError(e).code, when: 'resume' }),
      );
    }
  });
}
installVisibilityHandler.done = false;

/**
 * Opens the back camera and shows it in `video`. Safe to call repeatedly:
 * does nothing if the camera is already running, and shares one attempt if called twice at once.
 * Throws a CameraError on failure.
 */
export function startCamera(video: HTMLVideoElement): Promise<void> {
  installVisibilityHandler(video);
  if (isStreamLive() && video.srcObject === stream) {
    if (video.paused && !document.hidden) resumePlayback(video);
    return Promise.resolve();
  }
  if (starting) return starting;
  starting = open(video).finally(() => {
    starting = null;
  });
  return starting;
}

async function open(video: HTMLVideoElement): Promise<void> {
  const t0 = performance.now();
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    const e = new CameraError('INSECURE_CONTEXT');
    log.error('camera.error', { code: e.code });
    throw e;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    const e = new CameraError('UNSUPPORTED');
    log.error('camera.error', { code: e.code });
    throw e;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      // "ideal" so laptops with only a front camera still work during development.
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });
  } catch (err) {
    const e = toCameraError(err);
    log.error('camera.error', { code: e.code, name: (err as Error)?.name });
    throw e;
  }

  if (document.hidden) {
    stopCamera('hidden');
    throw new CameraError('NOT_READY');
  }
  const opened = stream;
  const track = stream.getVideoTracks()[0];
  track?.addEventListener('ended', () => {
    // e.g. the OS took the camera away (phone call, another app).
    log.warn('camera.error', { code: 'TRACK_ENDED' });
    if (stream === opened) stream = null;
  });

  video.srcObject = stream;
  resumePlayback(video);
  await waitForFrames(video);

  const s = track?.getSettings();
  log.info('camera.start', {
    width: s?.width,
    height: s?.height,
    videoWidth: video.videoWidth,
    videoHeight: video.videoHeight,
    facingMode: s?.facingMode,
    frameRate: s?.frameRate,
    ms: Math.round(performance.now() - t0),
  });
}

/** Stops the camera (light goes off). startCamera() turns it back on. */
export function stopCamera(reason = 'manual'): void {
  if (!stream) return;
  stream.getTracks().forEach((t) => t.stop());
  stream = null;
  if (visibilityVideo) visibilityVideo.srcObject = null;
  log.info('camera.start', { stopped: true, reason });
}

// A paused or interrupted video can retain its last pixels and still have readyState >= 2.
// Require new frames before any mode reads from it, including local QR decoding.
function freshFrame(video: HTMLVideoElement): Promise<boolean> {
  const source = video.srcObject;
  const initial = video.currentTime;
  return new Promise((resolve) => {
    let callback: number | undefined;
    let previous: VideoFrameCallbackMetadata | undefined;
    // A browser can expose frame callbacks but never deliver them for a live camera.
    // Check playback in parallel, even if the callback API is present.
    const poll = setInterval(() => {
      if (video.currentTime > initial && isCameraReady(video)) finish(true);
    }, 50);
    let finished = false;
    const timer = setTimeout(() => finish(false), 1200);
    function finish(ok: boolean) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      clearInterval(poll);
      if (callback !== undefined) video.cancelVideoFrameCallback?.(callback);
      resolve(ok && !document.hidden && source === video.srcObject && isCameraReady(video));
    }
    function frame(_now: number, meta: VideoFrameCallbackMetadata) {
      if (finished) return;
      if (
        previous &&
        (meta.mediaTime > previous.mediaTime || meta.presentedFrames > previous.presentedFrames) &&
        isCameraReady(video)
      )
        return finish(true);
      previous = meta;
      listen();
    }
    function listen() {
      try {
        callback = video.requestVideoFrameCallback?.(frame);
      } catch {
        // Keep the playback clock check running when registration fails.
        callback = undefined;
      }
    }
    listen();
  });
}

let recovering: Promise<void> | null = null;
async function recover(video: HTMLVideoElement) {
  if (document.hidden) throw new CameraError('NOT_READY');
  await startCamera(video);
  const original = video.srcObject;
  if (await freshFrame(video)) return;
  if (document.hidden || video.srcObject !== original) throw new CameraError('NOT_READY');
  stopCamera('stalled');
  await startCamera(video);
  if (!(await freshFrame(video))) {
    log.warn('camera.error', {
      code: 'NOT_READY',
      when: 'afterRestart',
      paused: video.paused,
      readyState: video.readyState,
      live: isStreamLive(),
      muted: stream?.getVideoTracks()[0]?.muted,
    });
    throw new CameraError('NOT_READY');
  }
}
export function ensureCamera(video: HTMLVideoElement): Promise<void> {
  recovering ??= recover(video).finally(() => {
    recovering = null;
  });
  return recovering;
}

/** Returns base64 JPEG (no data: prefix), longer side ≤ CONFIG.IMAGE_MAX_WIDTH. Throws CameraError. */
export async function captureFrame(video: HTMLVideoElement): Promise<string> {
  if (!isCameraReady(video)) throw new CameraError('NOT_READY');
  const t0 = performance.now();
  const { width, height } = scaledSize(video.videoWidth, video.videoHeight, CONFIG.IMAGE_MAX_WIDTH);

  canvas ??= document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new CameraError('CAPTURE_FAILED', 'no 2d context');
  ctx.drawImage(video, 0, 0, width, height);

  // Try the normal quality first; drop quality once if the photo is too big for the server.
  let quality: number = CONFIG.JPEG_QUALITY;
  let base64 = stripDataUrlPrefix(canvas.toDataURL('image/jpeg', quality));
  if (base64.length > CONFIG.MAX_IMAGE_BASE64_CHARS) {
    quality = 0.5;
    base64 = stripDataUrlPrefix(canvas.toDataURL('image/jpeg', quality));
  }
  if (base64.length < 100) throw new CameraError('CAPTURE_FAILED', 'empty image');

  log.debug('capture.done', {
    width,
    height,
    quality,
    chars: base64.length,
    kb: Math.round((base64.length * 3) / 4 / 1024),
    ms: Math.round(performance.now() - t0),
  });
  return base64;
}
