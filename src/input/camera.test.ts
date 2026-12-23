import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CAMERA_MESSAGES,
  CameraError,
  ensureCamera,
  isCameraReady,
  startCamera,
  stopCamera,
  scaledSize,
  stripDataUrlPrefix,
  toCameraError,
} from './camera';

describe('scaledSize', () => {
  it('caps the longer side of a landscape frame', () => {
    expect(scaledSize(1280, 720, 768)).toEqual({ width: 768, height: 432 });
  });

  it('caps the longer side of a portrait frame (phones held upright)', () => {
    expect(scaledSize(720, 1280, 768)).toEqual({ width: 432, height: 768 });
  });

  it('never upscales a small frame', () => {
    expect(scaledSize(640, 480, 768)).toEqual({ width: 640, height: 480 });
  });
});

describe('stripDataUrlPrefix', () => {
  it('removes the data: prefix', () => {
    expect(stripDataUrlPrefix('data:image/jpeg;base64,AbC=')).toBe('AbC=');
  });

  it('leaves plain base64 alone', () => {
    expect(stripDataUrlPrefix('AbC=')).toBe('AbC=');
  });
});

describe('toCameraError', () => {
  const named = (name: string) => Object.assign(new Error('x'), { name });

  it.each([
    ['NotAllowedError', 'PERMISSION_DENIED'],
    ['SecurityError', 'PERMISSION_DENIED'],
    ['NotFoundError', 'NO_CAMERA'],
    ['OverconstrainedError', 'NO_CAMERA'],
    ['NotReadableError', 'CAMERA_BUSY'],
    ['SomethingElse', 'UNKNOWN'],
  ])('%s → %s', (name, code) => {
    expect(toCameraError(named(name)).code).toBe(code);
  });

  it('keeps an existing CameraError', () => {
    const e = new CameraError('NOT_READY');
    expect(toCameraError(e)).toBe(e);
  });

  it('every error has a spoken sentence that says what to do', () => {
    for (const msg of Object.values(CAMERA_MESSAGES)) {
      expect(msg.length).toBeGreaterThan(10);
      expect(msg).toMatch(/[.]$/);
    }
    expect(new CameraError('PERMISSION_DENIED').spoken).toMatch(/permission/i);
  });
});

vi.mock('../lib/logger', () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

describe('camera recovery', () => {
  const tracks: Array<{ stop: ReturnType<typeof vi.fn>; muted: boolean }> = [];
  const getUserMedia = vi.fn(async () => {
    const track = {
      readyState: 'live',
      muted: false,
      stop: vi.fn(),
      getSettings: () => ({}),
      addEventListener: vi.fn(),
    };
    tracks.push(track);
    return { getVideoTracks: () => [track], getTracks: () => [track] };
  });
  let video: HTMLVideoElement;
  let frame: VideoFrameRequestCallback;
  const doc = { hidden: false, addEventListener: vi.fn() };
  beforeEach(async () => {
    vi.useFakeTimers();
    tracks.length = 0;
    doc.hidden = false;
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', { isSecureContext: true });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    video = {
      readyState: 2,
      videoWidth: 640,
      currentTime: 1,
      paused: false,
      ended: false,
      play: vi.fn(async () => {
        Object.assign(video, { paused: false });
      }),
      requestVideoFrameCallback: vi.fn((cb: VideoFrameRequestCallback) => {
        frame = cb;
        return 1;
      }),
      cancelVideoFrameCallback: vi.fn(),
    } as unknown as HTMLVideoElement;
    await startCamera(video);
  });
  afterEach(() => {
    stopCamera();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  function deliver(mediaTime: number) {
    frame(0, { mediaTime } as VideoFrameCallbackMetadata);
  }
  it('resumes an interrupted preview without waiting for another scan', () => {
    Object.assign(video, { paused: true });
    const pause = doc.addEventListener.mock.calls.find(([type]) => type === 'pause')![1];
    pause({ target: video });
    expect(video.paused).toBe(false);
    expect(tracks).toHaveLength(1);
  });
  it('ignores a repeated timestamp until frames advance', async () => {
    Object.assign(video, { paused: true });
    expect(isCameraReady(video)).toBe(false);
    const done = vi.fn();
    const ready = ensureCamera(video).then(done);
    await vi.advanceTimersByTimeAsync(0);
    deliver(1);
    deliver(1);
    await vi.advanceTimersByTimeAsync(50);
    expect(done).not.toHaveBeenCalled();
    deliver(2);
    await ready;
    expect(tracks).toHaveLength(1);
  });
  it.each(['silent', 'throwing', 'fixed timestamp'])(
    'accepts moving video with %s frame callbacks',
    async (mode) => {
      if (mode === 'throwing')
        video.requestVideoFrameCallback = () => {
          throw new Error('Unavailable');
        };
      const ready = ensureCamera(video);
      await vi.advanceTimersByTimeAsync(80);
      if (mode === 'fixed timestamp') {
        deliver(0);
        deliver(0);
      }
      video.currentTime += 0.1;
      await vi.advanceTimersByTimeAsync(60);
      await ready;
      expect(tracks).toHaveLength(1);
      expect(vi.getTimerCount()).toBe(0);
    },
  );
  it('uses advancing frame counts when timestamps are fixed', async () => {
    const ready = ensureCamera(video);
    await vi.advanceTimersByTimeAsync(0);
    for (const presentedFrames of [11, 12])
      frame(0, { mediaTime: 0, presentedFrames } as VideoFrameCallbackMetadata);
    await ready;
    expect(tracks).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('does not accept clock changes when playback remains paused', async () => {
    const ready = ensureCamera(video);
    await vi.advanceTimersByTimeAsync(10);
    Object.assign(video, { paused: true, currentTime: 2 });
    await vi.advanceTimersByTimeAsync(1200);
    expect(tracks).toHaveLength(2);
    deliver(1);
    deliver(2);
    await ready;
  });
  it('shares one restart when the video stalls', async () => {
    const one = ensureCamera(video);
    const two = ensureCamera(video);
    await vi.advanceTimersByTimeAsync(1201);
    expect(tracks[0].stop).toHaveBeenCalledOnce();
    expect(tracks).toHaveLength(2);
    deliver(3);
    deliver(4);
    await Promise.all([one, two]);
  });
  it('refuses capture when the replacement stream is also frozen', async () => {
    const check = expect(ensureCamera(video)).rejects.toMatchObject({ code: 'NOT_READY' });
    await vi.advanceTimersByTimeAsync(2500);
    await check;
    expect(tracks).toHaveLength(2);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('uses advancing playback time if frame callbacks are unavailable', async () => {
    Object.assign(video, { requestVideoFrameCallback: undefined });
    const ready = ensureCamera(video);
    await vi.advanceTimersByTimeAsync(60);
    video.currentTime = 2;
    await vi.advanceTimersByTimeAsync(60);
    await ready;
    expect(tracks).toHaveLength(1);
  });
  it('never restarts a camera after the tab goes into the background', async () => {
    const check = expect(ensureCamera(video)).rejects.toMatchObject({ code: 'NOT_READY' });
    await vi.advanceTimersByTimeAsync(50);
    doc.hidden = true;
    stopCamera('hidden');
    await vi.advanceTimersByTimeAsync(1250);
    await check;
    expect(tracks).toHaveLength(1);
  });
  it('rejects a muted track even with buffered pixels', () => {
    tracks[0].muted = true;
    expect(isCameraReady(video)).toBe(false);
  });
});
