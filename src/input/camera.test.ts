import { describe, expect, it } from 'vitest';
import {
  CAMERA_MESSAGES,
  CameraError,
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
