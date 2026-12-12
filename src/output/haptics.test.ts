import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HapticName } from '../../shared/events';

const ALL_HAPTICS: HapticName[] = ['capture', 'success', 'error', 'modeChange', 'tick'];

/** A fresh copy of haptics.ts, with `navigator` replaced. */
async function load(navigator: unknown) {
  vi.resetModules();
  vi.stubGlobal('navigator', navigator);
  return import('./haptics');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('vibrate', () => {
  it('every haptic has a pattern of positive durations', async () => {
    const { PATTERNS } = await load({});
    for (const name of ALL_HAPTICS) {
      expect(PATTERNS[name].length).toBeGreaterThan(0);
      expect(PATTERNS[name].every((ms) => ms > 0)).toBe(true);
    }
  });

  it('plays the pattern for the name', async () => {
    const vibrateFn = vi.fn(() => true);
    const { vibrate, PATTERNS, hapticsSupported } = await load({ vibrate: vibrateFn });
    expect(hapticsSupported()).toBe(true);
    vibrate('error');
    expect(vibrateFn).toHaveBeenCalledWith(PATTERNS.error);
  });

  it('does nothing where the Vibration API is missing (iOS Safari)', async () => {
    const { vibrate, hapticsSupported } = await load({ userAgent: 'iPhone' });
    expect(hapticsSupported()).toBe(false);
    expect(() => vibrate('success')).not.toThrow();
  });

  it('respects the "Vibration" setting, read on every call', async () => {
    const vibrateFn = vi.fn(() => true);
    const { vibrate, bindHapticsSetting } = await load({ vibrate: vibrateFn });
    let on = false;
    bindHapticsSetting(() => on);
    vibrate('tick');
    expect(vibrateFn).not.toHaveBeenCalled();
    on = true;
    vibrate('tick');
    expect(vibrateFn).toHaveBeenCalledTimes(1);
  });

  it('never throws, even if the browser does', async () => {
    const { vibrate } = await load({
      vibrate: () => {
        throw new Error('blocked');
      },
    });
    expect(() => vibrate('capture')).not.toThrow();
  });
});
