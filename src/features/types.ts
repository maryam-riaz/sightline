import type { RefObject } from 'react';
import type { Say } from '../output/say';
import type { Settings } from '../settings/settings';

/** The full-screen modes opened from the Modes menu. Shopping has its own dialog. */
export type FeatureId =
  'menu' | 'shopping' | 'compare' | 'find' | 'appliance' | 'clothing' | 'labels';

/** What every full-screen mode gets from App. */
export interface FeatureProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  say: Say;
  settings: Settings;
  close: () => void;
}
