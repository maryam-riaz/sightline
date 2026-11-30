/**
 * Tutorial state for the app. Owner: Member 3. The logic is pure (onboarding.ts); this hook
 * only keeps the current step and logs every step event.
 *
 * The ref is updated synchronously, so two quick gestures in a row always see the latest step.
 */
import { useCallback, useRef, useState } from 'react';
import type { GestureName } from '../../shared/events';
import { log } from '../lib/logger';
import {
  handleTutorialGesture,
  startTutorial,
  WAITING,
  type TutorialResult,
  type TutorialState,
} from './onboarding';
import type { Settings } from './settings';

export function useTutorial() {
  const [state, setState] = useState<TutorialState>(WAITING);
  const stateRef = useRef<TutorialState>(WAITING);

  const apply = useCallback((r: TutorialResult, gesture: GestureName | null) => {
    stateRef.current = r.state;
    setState(r.state);
    log.info('tutorial.step', {
      event: r.event,
      step: r.state.phase === 'running' ? r.state.step + 1 : null,
      gesture,
    });
    return r;
  }, []);

  /** Start from step 1 (replay from settings). */
  const start = useCallback((s: Settings) => apply(startTutorial(s), null), [apply]);

  /** A gesture made during the tutorial (first launch: the first touch starts it). */
  const input = useCallback(
    (gesture: GestureName, s: Settings) =>
      apply(handleTutorialGesture(stateRef.current, gesture, s), gesture),
    [apply],
  );

  return { state, start, input };
}
