import { useCaptionPages } from '../../output/useCaptionPages';
import { useEffect } from 'react';
import { registerPad, requestVoice } from '../../input/padCommands';
import { useAppGestures } from '../../input/gestures';
import type { Say } from '../../output/say';

interface Props {
  title: string;
  controls?: () => void;
  label: string;
  message: string;
  say: Say;
  longPressMs: number;
  /** Only for screens whose instructions follow the setting: here a double tap would act twice. */
  singleTapMode?: boolean;
  move?: (step: 1 | -1) => void;
  select: () => void;
  back: () => void;
  review?: () => void;
  /** What the voice command "take photo" does here. Leave out where nothing is photographed. */
  photo?: () => void;
}

// One touch surface, including the text. Native activation supports keyboards and
// assistive technology. Pointer clicks are handled only by the recognizer.
export function GesturePad({
  title,
  controls,
  label,
  message,
  say,
  longPressMs,
  singleTapMode = false,
  move,
  select,
  back,
  review,
  photo,
}: Props) {
  useEffect(() => registerPad({ back, photo }));
  const { ref, overflow, action: pageAction, advance } = useCaptionPages(label + '\n' + message);
  const up = review ?? advance;
  const bind = useAppGestures(
    (action) => {
      switch (action.type) {
        case 'NEXT_MODE':
          move?.(1);
          break;
        case 'PREV_MODE':
          move?.(-1);
          break;
        case 'CAPTURE':
          select();
          break;
        case 'STOP_SPEAKING':
          back();
          break;
        case 'REPEAT_LAST':
          void say(message);
          break;
        case 'OPEN_SETTINGS':
          up();
          break;
        case 'TOGGLE_DETAIL': // two-finger tap
          requestVoice();
          break;
      }
    },
    { screen: 'main', singleTapMode, longPressMs },
  );

  return (
    <div className="mode-screen">
      <button
        type="button"
        className="shop-pad"
        {...bind()}
        autoFocus
        aria-label={title + ', ' + label}
        aria-describedby="shop-instructions"
        onClick={(event) => {
          if (event.detail === 0) select();
        }}
        onKeyDown={(event) => {
          switch (event.key) {
            case 'ArrowRight':
              move?.(1);
              break;
            case 'ArrowLeft':
              move?.(-1);
              break;
            case 'ArrowDown':
              back();
              break;
            case 'ArrowUp':
              up();
              break;
            default:
              return;
          }
          event.preventDefault();
        }}
      >
        <span className="mode-caption">
          <span className="captions__status">{title}</span>
          <span className="mode-copy" ref={ref}>
            <strong>{label}</strong>
            <span id="shop-instructions" aria-live="polite">
              {message}
            </span>
          </span>
        </span>
      </button>
      <div className="mode-actions">
        <button type="button" onClick={back}>
          Back
        </button>
        {controls && (
          <button type="button" onClick={controls}>
            Manual controls
          </button>
        )}
        {overflow && (
          <button type="button" onClick={advance}>
            {pageAction}
          </button>
        )}
      </div>
    </div>
  );
}
